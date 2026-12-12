import { fail } from '@sveltejs/kit';
import {
	deletePost,
	exceedsRenderBudget,
	getPostGroups,
	parseUploadedPost,
	savePost,
	slugify,
	type PostLang
} from '$lib/server/posts';
import { deleteImage, listImages, saveImage } from '$lib/server/media';
import { markGone } from '$lib/server/gone';
import { credentialWarnings, requireSession } from '$lib/server/auth';
import { isValidSlug } from '$lib/server/validate';
import type { Actions, PageServerLoad } from './$types';

const MAX_FILE_SIZE = 1024 * 1024; // 1 MB
const MAX_FILES = 20; // per request, so one submit cannot fill the disk or the API
const ALLOWED = /\.(md|markdown|txt)$/i;

type UploadResult = {
	success: string | null;
	error: string | null;
	warnings: string[];
	uploaded: string[];
};

/** Keep every action result the same shape so the page can read all fields. */
function result(partial: Partial<UploadResult>): UploadResult {
	return { success: null, error: null, warnings: [], uploaded: [], ...partial };
}

export const load: PageServerLoad = async () => {
	const [groups, images] = await Promise.all([getPostGroups(), listImages()]);
	return { groups, images, warnings: credentialWarnings() };
};

export const actions: Actions = {
	upload: async ({ request, cookies }) => {
		requireSession(cookies);

		const form = await request.formData();
		const fallbackLang: PostLang = form.get('lang')?.toString() === 'en' ? 'en' : 'hu';

		const files = form
			.getAll('files')
			.filter((entry): entry is File => entry instanceof File && entry.size > 0)
			.slice(0, MAX_FILES);

		if (files.length === 0) {
			return fail(400, result({ error: 'Nincs kiválasztott fájl.' }));
		}

		const uploaded: string[] = [];
		const warnings: string[] = [];

		for (const file of files) {
			if (!ALLOWED.test(file.name)) {
				warnings.push(`${file.name}: csak .md, .markdown vagy .txt tölthető fel.`);
				continue;
			}

			if (file.size > MAX_FILE_SIZE) {
				warnings.push(`${file.name}: a fájl nagyobb 1 MB-nál.`);
				continue;
			}

			const raw = await file.text();
			if (!raw.trim()) {
				warnings.push(`${file.name}: üres fájl.`);
				continue;
			}

			const parsed = parseUploadedPost(file.name, raw);

			// Pathological markdown (huge emphasis runs, deep nesting) makes the
			// parser quadratic or throw, so it is refused here rather than on every
			// request the post is listed.
			if (await exceedsRenderBudget(parsed.body)) {
				warnings.push(
					`${file.name}: a bejegyzés szerkezete túl bonyolult (a feldolgozás túl lassú), ezért nem töltöttem fel.`
				);
				continue;
			}
			const lang: PostLang = parsed.lang ?? fallbackLang;
			const title = (parsed.title || 'Cím nélküli bejegyzés').trim();
			const slug = parsed.slug || slugify(title);

			if (!slug) {
				warnings.push(
					`${file.name}: nem sikerült fájlnevet képezni. Adj meg egy slug: sort a fejlécben.`
				);
				continue;
			}

			try {
				const fileName = await savePost({
					slug,
					lang,
					title,
					description: parsed.description,
					date: parsed.date,
					tags: parsed.tags,
					body: parsed.body
				});
				uploaded.push(`${fileName} (${lang.toUpperCase()})`);
			} catch (error) {
				console.error('Post upload failed', error);
				warnings.push(`${file.name}: a mentés nem sikerült.`);
			}
		}

		if (uploaded.length === 0) {
			return fail(400, result({ error: 'Egyetlen bejegyzés sem került feltöltésre.', warnings }));
		}

		return result({
			success: `Feltöltve: ${uploaded.length} fájl.`,
			uploaded,
			warnings
		});
	},

	delete: async ({ request, cookies }) => {
		requireSession(cookies);

		const form = await request.formData();
		const slug = form.get('slug')?.toString() ?? '';
		const langRaw = form.get('lang')?.toString();
		const lang: PostLang | undefined = langRaw === 'hu' || langRaw === 'en' ? langRaw : undefined;

		if (!slug) {
			return fail(400, result({ error: 'Hiányzó bejegyzés azonosító.' }));
		}

		// The slug becomes a file name, so anything outside the slug alphabet is
		// rejected before it reaches the filesystem or the API.
		if (!isValidSlug(slug)) {
			return fail(400, result({ error: 'Érvénytelen bejegyzés azonosító.' }));
		}

		const removed = await deletePost(slug, lang);

		if (removed === 0) {
			return fail(404, result({ error: 'Nem található ilyen bejegyzés.' }));
		}

		// The old link of a slug with no post left answers 410, not 404. Deleting
		// one language of a post keeps the slug alive in the other one.
		const groups = await getPostGroups();
		if (!groups.some((group) => group.slug === slug)) await markGone(slug);

		return result({ success: `Törölve: ${removed} fájl.` });
	},

	uploadImage: async ({ request, cookies }) => {
		requireSession(cookies);

		const form = await request.formData();
		const files = form
			.getAll('images')
			.filter((entry): entry is File => entry instanceof File && entry.size > 0)
			.slice(0, MAX_FILES);

		if (files.length === 0) {
			return fail(400, result({ error: 'Nincs kiválasztott kép.' }));
		}

		const saved: string[] = [];
		const warnings: string[] = [];

		for (const file of files) {
			try {
				saved.push(await saveImage(file));
			} catch (error) {
				warnings.push(`${file.name}: ${(error as Error).message}.`);
			}
		}

		if (saved.length === 0) {
			return fail(400, result({ error: 'Egyetlen kép sem került feltöltésre.', warnings }));
		}

		return result({
			success: `Feltöltve: ${saved.length} kép. A markdown kód a galériában másolható.`,
			warnings
		});
	},

	deleteImage: async ({ request, cookies }) => {
		requireSession(cookies);

		const form = await request.formData();
		const name = form.get('name')?.toString() ?? '';

		if (!name) {
			return fail(400, result({ error: 'Hiányzó képnév.' }));
		}

		const removed = await deleteImage(name);

		if (!removed) {
			return fail(404, result({ error: 'Nem található ilyen kép.' }));
		}

		return result({ success: 'Kép törölve.' });
	}
};
