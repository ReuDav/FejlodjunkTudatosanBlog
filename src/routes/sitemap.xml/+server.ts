import type { RequestHandler } from './$types';
import { getAllPosts } from '$lib/server/posts';
import { escapeXml } from '$lib/server/xml';

/** Public pages; the admin and the admin notice page stay out of the index. */
const PAGES = ['/', '/blog', '/rolam', '/projektek', '/kapcsolat'];

export const GET: RequestHandler = async ({ url }) => {
	const posts = await getAllPosts();

	// Both languages share one URL, so a translated pair is a single entry with
	// the newest date of the two.
	const lastmod = new Map<string, string>();
	for (const post of posts) {
		const current = lastmod.get(post.slug);
		if (!current || post.date > current) lastmod.set(post.slug, post.date);
	}

	const entries = [
		...PAGES.map((path) => ({ path, lastmod: '' })),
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
