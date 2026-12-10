import type { RequestHandler } from './$types';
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

export const GET: RequestHandler = async ({ url }) => {
	const posts = await getAllPosts();

	// Both languages share one URL, so a translated pair is a single entry with
	// the newest date of the two. The date is the last text change (`updated`),
	// not the publication date, because that is what the reader sees changed.
	const lastmod = new Map<string, string>();
	for (const post of posts) {
		const current = lastmod.get(post.slug);
		if (!current || post.modified > current) lastmod.set(post.slug, post.modified);
	}

	// The homepage and the blog list change with the newest post.
	const newestPost = [...lastmod.values()].reduce(
		(latest, date) => (date > latest ? date : latest),
		''
	);

	const entries = [
		...PAGES.map((page) => ({ path: page.path, lastmod: page.lastmod ?? newestPost })),
		...[...lastmod].map(([slug, date]) => ({ path: `/blog/${slug}`, lastmod: date }))
	];

	const body = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...entries.map((entry) =>
			[
				'\t<url>',
				`\t\t<loc>${escapeXml(url.origin + entry.path)}</loc>`,
				...(entry.lastmod ? [`\t\t<lastmod>${entry.lastmod}</lastmod>`] : []),
				'\t</url>'
			].join('\n')
		),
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
