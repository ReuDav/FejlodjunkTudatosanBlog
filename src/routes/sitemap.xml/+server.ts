import type { RequestHandler } from './$types';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '$lib/i18n';
import { localePath } from '$lib/i18n/paths';
import { getAllPosts } from '$lib/server/posts';
import { escapeXml } from '$lib/server/xml';

/**
 * Public pages; the admin and the admin notice page stay out of the index.
 * `lastmod: null` means the page follows the newest post, because the homepage
 * and the blog list show posts. The other pages have no data source, so their
 * date must be bumped by hand when the page text changes; a build date would
 * claim every page changed on every deploy.
 */
const PAGES: { path: string; lastmod: string | null }[] = [
	{ path: '/', lastmod: null },
	{ path: '/blog', lastmod: null },
	{ path: '/rolam', lastmod: '2026-12-08' },
	{ path: '/projektek', lastmod: '2026-12-08' },
	{ path: '/kapcsolat', lastmod: '2026-12-08' }
];

/**
 * A page or post with the lastmod date of each language it exists in. An
 * empty string means "no date" (a page without posts yet), while a missing
 * key means the page does not exist in that language.
 */
type Entry = { path: string; dates: Partial<Record<Locale, string>> };

export const GET: RequestHandler = async ({ url }) => {
	const posts = await getAllPosts();

	// One date per slug and language, the last text change (`updated`) rather
	// than the publication date, because that is what the reader sees changed.
	const bySlug = new Map<string, Partial<Record<Locale, string>>>();
	for (const post of posts) {
		const dates = bySlug.get(post.slug) ?? {};
		const current = dates[post.lang];
		if (!current || post.modified > current) dates[post.lang] = post.modified;
		bySlug.set(post.slug, dates);
	}

	const newestPost = posts.reduce(
		(latest, post) => (post.modified > latest ? post.modified : latest),
		''
	);

	const entries: Entry[] = [
		...PAGES.map((page) => {
			const date = page.lastmod ?? newestPost;
			return { path: page.path, dates: { hu: date, en: date } };
		}),
		...[...bySlug].map(([slug, dates]) => ({ path: `/blog/${slug}`, dates }))
	];

	// Each existing translation is its own <url> entry, and every entry lists
	// the alternates that exist: x-default points to Hungarian when it exists,
	// otherwise to the first language that does.
	const absolute = (path: string, locale: Locale) => escapeXml(url.origin + localePath(path, locale));

	const urls = entries.flatMap((entry) => {
		const langs = LOCALES.filter((locale) => entry.dates[locale] !== undefined);
		const xDefault = langs.includes(DEFAULT_LOCALE) ? DEFAULT_LOCALE : langs[0];
		const alternates = [...langs, 'x-default'].map((hreflang) => {
			const locale = hreflang === 'x-default' ? xDefault : (hreflang as Locale);
			return `\t\t<xhtml:link rel="alternate" hreflang="${hreflang}" href="${absolute(entry.path, locale)}" />`;
		});

		return langs.map((locale) => {
			const lastmod = entry.dates[locale];
			return [
				'\t<url>',
				`\t\t<loc>${absolute(entry.path, locale)}</loc>`,
				...(lastmod ? [`\t\t<lastmod>${lastmod}</lastmod>`] : []),
				...alternates,
				'\t</url>'
			].join('\n');
		});
	});

	const body = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
		...urls,
		'</urlset>',
		''
	].join('\n');

	return new Response(body, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};
