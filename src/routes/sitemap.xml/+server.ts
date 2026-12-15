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

type Entry = {
	/** The bare path without a language prefix (`/blog/slug`). */
	path: string;
	lastmod: string;
	/** The languages this page exists in. */
	langs: Locale[];
	/** Lastmod per language when the two versions can differ. */
	dates?: Partial<Record<Locale, string>>;
};

export const GET: RequestHandler = async ({ url }) => {
	const posts = await getAllPosts();

	// One entry per slug and language, with the newest date of that language's
	// version. The date is the last text change (`updated`), not the publication
	// date, because that is what the reader sees changed.
	const bySlug = new Map<string, Partial<Record<Locale, string>>>();
	for (const post of posts) {
		const dates = bySlug.get(post.slug) ?? {};
		const current = dates[post.lang];
		if (!current || post.modified > current) dates[post.lang] = post.modified;
		bySlug.set(post.slug, dates);
	}

	// The homepage and the blog list change with the newest post.
	const newestPost = [...bySlug.values()]
		.flatMap((dates) => Object.values(dates))
		.reduce((latest, date) => (date && date > latest ? date : latest), '');

	const entries: Entry[] = [
		...PAGES.map((page) => ({
			path: page.path,
			lastmod: page.lastmod ?? newestPost,
			langs: [...LOCALES]
		})),
		...[...bySlug].map(([slug, dates]) => ({
			path: `/blog/${slug}`,
			lastmod: Object.values(dates).reduce(
				(latest, date) => (date && date > latest ? date : latest),
				''
			),
			langs: LOCALES.filter((locale) => dates[locale]),
			dates
		}))
	];

	// Each existing translation is its own <url> entry, and every entry lists
	// the alternates that exist: x-default points to Hungarian when it exists,
	// otherwise to the first language that does.
	const alternateLinks = (entry: Entry): string[] =>
		[
			...entry.langs.map((locale) => ({ hreflang: locale, locale })),
			{
				hreflang: 'x-default',
				locale: entry.langs.includes(DEFAULT_LOCALE) ? DEFAULT_LOCALE : entry.langs[0]
			}
		].map(
			({ hreflang, locale }) =>
				`\t\t<xhtml:link rel="alternate" hreflang="${hreflang}" href="${escapeXml(
					url.origin + localePath(entry.path, locale)
				)}" />`
		);

	const urls = entries.flatMap((entry) =>
		entry.langs.map((locale) => {
			const lastmod = entry.dates?.[locale] ?? entry.lastmod;
			return [
				'\t<url>',
				`\t\t<loc>${escapeXml(url.origin + localePath(entry.path, locale))}</loc>`,
				...(lastmod ? [`\t\t<lastmod>${lastmod}</lastmod>`] : []),
				...alternateLinks(entry),
				'\t</url>'
			].join('\n');
		})
	);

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
