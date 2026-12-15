import { promises as fs } from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import { env } from '$env/dynamic/private';
import { OG_CARDS } from '$lib/data/og-cards';
import type { LocalisedPost, Post, PostGroup, PostLang, PostMeta } from '$lib/types';
import { deleteRemotePost, listRemotePosts, remoteConfigured, saveRemotePost } from './blogApi';
import { imageSize, type ImageSize } from './imageSize';
import { readImage } from './media';
import { slugify } from './slug';
import {
	MAX_BODY_LENGTH,
	MAX_DESCRIPTION_LENGTH,
	MAX_TITLE_LENGTH,
	cleanTags,
	text
} from './validate';

export type { LocalisedPost, Post, PostGroup, PostLang, PostMeta };

// Like the API settings, a CONTENT_DIR in .env reaches the app through
// $env/dynamic/private, not process.env, in development.
const POSTS_DIR = path.resolve(env.CONTENT_DIR ?? 'content/posts');
const FILE_PATTERN = /^(?<slug>.+)\.(?<lang>hu|en)\.(?<ext>md|markdown|txt)$/i;

/**
 * The posts that are committed to the repository, embedded at build time.
 * Serverless hosts (Vercel) have no content directory to read, so they serve
 * these copies. Locally the filesystem stays the source of truth, which keeps
 * a freshly uploaded post visible immediately.
 */
const BUNDLED = import.meta.glob('/content/posts/*.{md,markdown,txt}', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

function bundledFor(file: string): string | undefined {
	return BUNDLED[`/content/posts/${file}`];
}

function bundledFiles(): string[] {
	return Object.keys(BUNDLED).map((key) => key.slice(key.lastIndexOf('/') + 1));
}

marked.setOptions({ gfm: true, breaks: false });

/**
 * A link is kept only when it starts with a scheme or path the page may use.
 * Testing the prefix (instead of decoding entities and parsing the scheme) is
 * both smaller and stricter: "javascript:" cannot start with "https://".
 */
const SAFE_LINK_PREFIX = /^(?:https?:\/\/|mailto:|tel:|\/|#)/i;

function isSafeLink(raw: string): boolean {
	const url = raw.trim();
	return !url || SAFE_LINK_PREFIX.test(url);
}

// The layout inserts this HTML with {@html}, and marked passes raw tags through
// unchanged, so a post containing <script> would run on the public page. Raw
// HTML is shown as text and links with an executable scheme are emptied.
marked.use({
	walkTokens(token) {
		if (token.type === 'link' || token.type === 'image') {
			if (typeof token.href === 'string' && !isSafeLink(token.href)) token.href = '';
		}
	},
	renderer: {
		html(token: { raw?: string; text?: string }) {
			return escapeHtml(token.raw ?? token.text ?? '');
		}
	}
});

/**
 * Rendering happens on every list request, so the HTML is cached per file
 * revision. Marked slows down badly on some inputs (long emphasis runs), which
 * would otherwise let one post stall every page view.
 */
const RENDER_CACHE_LIMIT = 200;
const renderCache = new Map<string, string>();

/** Above this a document is rejected at upload time instead of on each request. */
const RENDER_BUDGET_MS = 1500;

const HTML_ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
};

function escapeHtml(value: string): string {
	return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

async function renderHtml(key: string, body: string): Promise<string> {
	const cached = renderCache.get(key);
	if (cached !== undefined) return cached;

	let html: string;
	try {
		html = await marked.parse(body, { async: true });
	} catch (error) {
		// Deeply nested lists and quotes can exhaust the parser; show the source
		// instead of failing the whole page.
		console.error('Markdown render failed', error);
		html = `<pre>${escapeHtml(body)}</pre>`;
	}

	html = await decorateImages(html);

	if (renderCache.size >= RENDER_CACHE_LIMIT) renderCache.clear();
	renderCache.set(key, html);

	return html;
}

/** Reject documents that marked needs too long to render (a cheap DoS vector). */
export async function exceedsRenderBudget(body: string): Promise<boolean> {
	const started = performance.now();

	try {
		await marked.parse(body, { async: true });
	} catch {
		return true;
	}

	return performance.now() - started > RENDER_BUDGET_MS;
}

/* ----------------------------- frontmatter ----------------------------- */

type Frontmatter = Record<string, string>;

function splitFrontmatter(raw: string): { data: Frontmatter; body: string } {
	const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

	if (!text.startsWith('---')) return { data: {}, body: text };

	const end = text.indexOf('\n---', 3);
	if (end === -1) return { data: {}, body: text };

	const header = text.slice(3, end);
	const body = text.slice(end + 4).replace(/^\n+/, '');
	const data: Frontmatter = {};

	for (const line of header.split('\n')) {
		const match = line.match(/^\s*([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
		if (!match) continue;

		let value = match[2].trim();
		if (
			(value.startsWith('"') && value.endsWith('"')) ||
			(value.startsWith("'") && value.endsWith("'"))
		) {
			value = value.slice(1, -1);
		}

		data[match[1].toLowerCase()] = value;
	}

	return { data, body };
}

function parseTags(value: string | undefined): string[] {
	if (!value) return [];
	return value
		.replace(/^\[|\]$/g, '')
		.split(',')
		.map((tag) => tag.trim().replace(/^["']|["']$/g, ''))
		.filter(Boolean);
}

function normaliseDate(value: string | undefined, fallback: Date): string {
	if (value) {
		const iso = value.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
		if (iso) {
			const [, year, month, day] = iso;
			return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
		}

		const parsed = new Date(value);
		if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
	}

	return fallback.toISOString().slice(0, 10);
}

function firstHeading(body: string): string | undefined {
	const match = body.match(/^\s{0,3}#\s+(.+)$/m);
	return match ? match[1].trim() : undefined;
}

// Re-exported for the admin, which has always imported it from here.
export { slugify };

function titleFromSlug(slug: string): string {
	return slug
		.split('-')
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}

/**
 * The post's own card, or nothing when `npm run og` has not made it yet. The
 * list is written by that script, so a new post shows the site card instead of
 * an og:image that answers 404.
 */
function ogImageFor(slug: string, lang: PostLang): string | undefined {
	const card = `/og/${slug}.${lang}.jpg`;
	return OG_CARDS.includes(card) ? card : undefined;
}

/**
 * The pixel size of an uploaded image, cached by name. An upload gets a unique
 * name, so the bytes behind a name never change; a miss is cached too, because
 * a missing file or an unreadable header is not worth a second read.
 */
const sizeCache = new Map<string, ImageSize | null>();
const SIZE_CACHE_LIMIT = 200;

async function mediaSize(name: string): Promise<ImageSize | null> {
	const cached = sizeCache.get(name);
	if (cached !== undefined) return cached;

	let size: ImageSize | null = null;
	try {
		const data = await readImage(name);
		if (data) size = imageSize(new Uint8Array(data)) ?? null;
	} catch {
		size = null;
	}

	if (sizeCache.size >= SIZE_CACHE_LIMIT) sizeCache.clear();
	sizeCache.set(name, size);

	return size;
}

/** `/media/name.png` as a name, or undefined for any other source. */
function mediaNameFromSrc(src: string): string | undefined {
	const path = src.split(/[?#]/)[0];
	if (!path.startsWith('/media/')) return undefined;

	try {
		return decodeURIComponent(path.slice('/media/'.length));
	} catch {
		return undefined;
	}
}

/**
 * Post images are lazy and carry their size, so a picture below the fold does
 * not load early and the text does not shift while it arrives. Only images from
 * /media can be measured without downloading them; a remote image keeps no size
 * attributes but is still lazy.
 */
async function decorateImages(html: string): Promise<string> {
	const sources = new Set<string>();
	for (const match of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)) sources.add(match[1]);

	const sizes = new Map<string, ImageSize>();
	await Promise.all(
		[...sources].map(async (src) => {
			const name = mediaNameFromSrc(src);
			if (!name) return;

			const size = await mediaSize(name);
			if (size) sizes.set(src, size);
		})
	);

	return html.replace(/<img\b[^>]*>/g, (tag) => {
		const src = tag.match(/\bsrc="([^"]+)"/)?.[1] ?? '';
		const size = sizes.get(src);

		const extra = [
			size && !/\bwidth=/.test(tag) ? `width="${size.width}" height="${size.height}"` : '',
			/\bloading=/.test(tag) ? '' : 'loading="lazy"'
		]
			.filter(Boolean)
			.join(' ');

		if (!extra) return tag;

		const end = tag.endsWith('/>') ? '/>' : '>';
		const start = tag.slice(0, -end.length).trimEnd();
		return `${start} ${extra}${end}`;
	});
}

function countMinutes(body: string): number {
	const words = body.trim().split(/\s+/).filter(Boolean).length;
	return Math.max(1, Math.round(words / 200));
}

/* ------------------------------- reading ------------------------------- */

/** The file's text, from the disk or from the copy the build embedded. */
async function readRaw(file: string): Promise<string | undefined> {
	try {
		return await fs.readFile(path.join(POSTS_DIR, file), 'utf8');
	} catch {
		return bundledFor(file);
	}
}

async function readPost(file: string): Promise<Post | null> {
	const match = path.basename(file).match(FILE_PATTERN);
	if (!match?.groups) return null;

	const slug = match.groups.slug;
	const lang = match.groups.lang.toLowerCase() as PostLang;
	const fullPath = path.join(POSTS_DIR, file);

	let raw: string | undefined;
	let modified = new Date();
	let revision = 'bundled';

	try {
		const [contents, stats] = await Promise.all([
			fs.readFile(fullPath, 'utf8'),
			fs.stat(fullPath)
		]);
		raw = contents;
		modified = stats.mtime;
		revision = `${stats.mtimeMs}:${stats.size}`;
	} catch {
		raw = bundledFor(file);
	}

	if (!raw) return null;

	const { data, body } = splitFrontmatter(raw);
	const title = data.title || firstHeading(body) || titleFromSlug(slug);
	const description = data.description ?? '';
	const date = normaliseDate(data.date, modified);
	// `updated` is optional; without it the post counts as unchanged since it
	// was published. The file mtime is not used, because a deployed bundle gets
	// a fresh mtime on every build.

	const postSlug = data.slug ? slugify(data.slug) : slug;

	return {
		slug: postSlug,
		lang,
		title,
		description,
		date,
		modified: normaliseDate(data.updated ?? date, modified),
		tags: parseTags(data.tags),
		minutes: countMinutes(body),
		file,
		ogImage: ogImageFor(postSlug, lang),
		html: await renderHtml(`${file}:${revision}`, body)
	};
}

async function listFiles(): Promise<string[]> {
	try {
		const entries = await fs.readdir(POSTS_DIR, { withFileTypes: true });
		return entries
			.filter((entry) => entry.isFile() && FILE_PATTERN.test(entry.name))
			.map((entry) => entry.name);
	} catch {
		// Serverless hosts ship no content directory; use the build-time copies.
		return bundledFiles();
	}
}

/** Posts stored in the Railway API, rendered like the file-backed ones. */
async function readRemotePosts(): Promise<Post[]> {
	const remote = await listRemotePosts();
	if (!remote) return [];

	const posts: Post[] = [];

	for (const item of remote) {
		if (typeof item?.slug !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(item.slug)) continue;
		if (item.lang !== 'hu' && item.lang !== 'en') continue;
		if (typeof item.title !== 'string' || typeof item.body !== 'string') continue;
		if (!item.body.trim()) continue;

		const file = `${item.slug}.${item.lang}.md`;
		const revision = item.updatedAt ?? item.date ?? '';
		const date = normaliseDate(item.date, new Date());

		posts.push({
			slug: item.slug,
			lang: item.lang,
			title: item.title,
			description: typeof item.description === 'string' ? item.description : '',
			date,
			modified: normaliseDate(item.updatedAt ?? date, new Date()),
			tags: Array.isArray(item.tags)
				? item.tags.filter((tag): tag is string => typeof tag === 'string')
				: [],
			minutes: countMinutes(item.body),
			file,
			ogImage: ogImageFor(item.slug, item.lang),
			html: await renderHtml(`remote:${file}:${revision}`, item.body)
		});
	}

	return posts;
}

/**
 * Every post in both languages, newest first. The API holds what the admin
 * saved; the bundled/disk copies stay as a fallback, and an API copy replaces
 * the file of the same slug and language.
 */
export async function getAllPosts(): Promise<Post[]> {
	const [files, remote] = await Promise.all([listFiles(), readRemotePosts()]);
	const local = await Promise.all(files.map((file) => readPost(file)));

	const byKey = new Map<string, Post>();
	for (const post of local) {
		if (post) byKey.set(`${post.slug}:${post.lang}`, post);
	}
	for (const post of remote) byKey.set(`${post.slug}:${post.lang}`, post);

	return [...byKey.values()].sort(
		(a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)
	);
}

/** Posts grouped by slug so a translated pair shows up as one entry. */
export async function getPostGroups(): Promise<PostGroup[]> {
	const posts = await getAllPosts();
	const groups = new Map<string, PostGroup>();

	for (const post of posts) {
		const group = groups.get(post.slug) ?? { slug: post.slug, posts: {} };
		group.posts[post.lang] = post;
		groups.set(post.slug, group);
	}

	return [...groups.values()].sort((a, b) => {
		const dateA = newestDate(a);
		const dateB = newestDate(b);
		return dateB.localeCompare(dateA);
	});
}

function newestDate(group: PostGroup): string {
	return Object.values(group.posts)
		.map((post) => post?.date ?? '')
		.reduce((latest, date) => (date > latest ? date : latest), '');
}

/** Newest-first list in the requested language, falling back per post. */
export async function getPostsForLocale(locale: PostLang): Promise<LocalisedPost[]> {
	const groups = await getPostGroups();
	const fallbackLang: PostLang = locale === 'hu' ? 'en' : 'hu';

	const items: LocalisedPost[] = [];

	for (const group of groups) {
		const exact = group.posts[locale];
		if (exact) {
			items.push({ post: exact, fallback: false });
			continue;
		}

		const other = group.posts[fallbackLang];
		if (other) items.push({ post: other, fallback: true });
	}

	return items;
}

export async function getPost(
	slug: string,
	locale: PostLang
): Promise<{ post: Post; requested: PostLang; available: PostLang[] } | null> {
	const posts = await getAllPosts();
	const forSlug = posts.filter((post) => post.slug === slug);
	if (forSlug.length === 0) return null;

	// The languages that exist for this slug, so the page can list its true
	// alternates in hreflang.
	const available = forSlug.map((post) => post.lang);

	const exact = forSlug.find((post) => post.lang === locale);
	if (exact) return { post: exact, requested: locale, available };

	const other = forSlug[0];
	return { post: other, requested: locale, available };
}

/**
 * The current slug of a post whose file name no longer matches its frontmatter
 * slug. An old link only carries the file name, so a rename answers with a 301
 * to the new slug instead of a 404. Only the files of that one name are read,
 * so the answer does not parse and render every post.
 */
export async function renamedTo(slug: string): Promise<string | undefined> {
	for (const file of await listFiles()) {
		if (FILE_PATTERN.exec(file)?.groups?.slug !== slug) continue;

		const raw = await readRaw(file);
		if (!raw) continue;

		const current = splitFrontmatter(raw).data.slug;
		if (current && slugify(current) !== slug) return slugify(current);
	}

	return undefined;
}

/* ------------------------------- writing ------------------------------- */

export type SaveInput = {
	slug: string;
	lang: PostLang;
	title: string;
	description?: string;
	date?: string;
	tags?: string[];
	body: string;
};

export async function savePost(input: SaveInput): Promise<string> {
	const slug = slugify(input.slug) || slugify(input.title) || `bejegyzes-${Date.now()}`;
	const fileName = `${slug}.${input.lang}.md`;

	// The action validates too, but this is the last place before the filesystem
	// and the API, so the values are clamped here as well.
	const title = text(input.title, MAX_TITLE_LENGTH) || 'Cím nélküli bejegyzés';
	const description = text(input.description, MAX_DESCRIPTION_LENGTH);
	const tags = cleanTags(input.tags);
	const body = text(input.body, MAX_BODY_LENGTH);

	// With the API configured it is the store; the disk stays the source for a
	// machine without one (and for posts that live in git).
	if (remoteConfigured()) {
		await saveRemotePost({
			slug,
			lang: input.lang,
			title,
			description,
			date: normaliseDate(input.date, new Date()),
			tags,
			body
		});

		return fileName;
	}

	await fs.mkdir(POSTS_DIR, { recursive: true });
	const frontmatter = [
		'---',
		`title: ${JSON.stringify(title)}`,
		...(description ? [`description: ${JSON.stringify(description)}`] : []),
		`date: ${normaliseDate(input.date, new Date())}`,
		...(tags.length ? [`tags: [${tags.join(', ')}]`] : []),
		'---',
		''
	].join('\n');

	const target = path.join(POSTS_DIR, fileName);
	const temp = `${target}.tmp`;
	await fs.writeFile(temp, `${frontmatter}\n${body}\n`, 'utf8');
	await fs.rename(temp, target);

	// Remove same slug/kind files with other extensions so a re-upload replaces them.
	for (const extension of ['txt', 'markdown']) {
		await fs.rm(path.join(POSTS_DIR, `${slug}.${input.lang}.${extension}`), { force: true });
	}

	return fileName;
}

/** Delete one language of a post, or every version of the slug. */
export async function deletePost(slug: string, lang?: PostLang): Promise<number> {
	let removed = 0;

	if (remoteConfigured()) {
		try {
			removed += await deleteRemotePost(slug, lang);
		} catch (error) {
			console.error('blog API: a törlés nem sikerült', error);
		}
	}

	const files = await listFiles();

	for (const file of files) {
		const match = file.match(FILE_PATTERN);
		if (!match?.groups) continue;
		if (match.groups.slug !== slug) continue;
		if (lang && match.groups.lang.toLowerCase() !== lang) continue;

		try {
			await fs.rm(path.join(POSTS_DIR, file), { force: true });
			removed += 1;
		} catch {
			// The deployed bundle is read-only; nothing to remove on disk.
		}
	}

	return removed;
}

/** Parse an uploaded .md/.txt file into the fields the form expects. */
export function parseUploadedPost(
	fileName: string,
	raw: string
): { lang?: PostLang; slug?: string; title?: string; description?: string; date?: string; tags: string[]; body: string } {
	const { data, body } = splitFrontmatter(raw);

	const nameWithoutExt = fileName.replace(/\.(md|markdown|txt)$/i, '');
	const langSuffix = nameWithoutExt.match(/^(?<base>.+)\.(?<lang>hu|en)$/i);

	const explicitLang = data.lang?.toLowerCase();
	const lang = (explicitLang === 'hu' || explicitLang === 'en'
		? explicitLang
		: langSuffix?.groups?.lang.toLowerCase()) as PostLang | undefined;

	const baseName = langSuffix?.groups?.base ?? nameWithoutExt;
	const title = data.title || firstHeading(body) || titleFromSlug(baseName);

	return {
		lang,
		slug: data.slug ? slugify(data.slug) : slugify(baseName || title),
		title,
		description: data.description,
		date: data.date,
		tags: parseTags(data.tags),
		body
	};
}
