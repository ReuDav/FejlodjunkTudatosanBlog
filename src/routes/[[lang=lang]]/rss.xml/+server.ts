import type { RequestHandler } from './$types';
import { DEFAULT_LOCALE, isLocale, t, type Locale } from '$lib/i18n';
import { localePath } from '$lib/i18n/paths';
import { getAllPosts, type Post } from '$lib/server/posts';
import { site } from '$lib/data/site';
import { escapeXml } from '$lib/server/xml';

const MAX_ITEMS = 30;
const MAX_SUMMARY = 400;

/** Feed readers expect plain text, and the excerpt must not carry markup. */
function plainText(html: string): string {
	return html
		.replace(/<[^>]*>/g, ' ')
		.replace(/&[a-zA-Z#0-9]+;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

function summarise(description: string, html: string): string {
	const text = description.trim() || plainText(html);
	if (text.length <= MAX_SUMMARY) return text;
	return `${text.slice(0, MAX_SUMMARY - 1).trimEnd()}…`;
}

/** Post dates are normalised to YYYY-MM-DD; noon UTC keeps the day stable. */
function pubDate(isoDate: string): string {
	return new Date(`${isoDate}T12:00:00Z`).toUTCString();
}

export const GET: RequestHandler = async ({ url, params }) => {
	// `/en/rss.xml` is the English feed; the old `?lang=en` on `/rss.xml` still
	// works until the plan moves readers to the new URL.
	const requested = url.searchParams.get('lang');
	const locale: Locale = isLocale(params.lang)
		? params.lang
		: isLocale(requested)
			? requested
			: DEFAULT_LOCALE;

	const all = await getAllPosts();

	// One item per slug: the requested language when it exists, otherwise the
	// other translation, exactly like the blog list on the site.
	const bySlug = new Map<string, Post>();
	for (const post of all) {
		const current = bySlug.get(post.slug);
		if (!current || (post.lang === locale && current.lang !== locale)) {
			bySlug.set(post.slug, post);
		}
	}

	const posts = [...bySlug.values()]
		.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title))
		.slice(0, MAX_ITEMS);
	const origin = url.origin;
	const self = `${origin}${localePath('/rss.xml', locale)}`;

	// The feed reports the last text change of each post and of the channel, so a
	// corrected post moves to the top of the reader's list without a new slug.
	const newestModified = posts.reduce(
		(latest, post) => (post.modified > latest ? post.modified : latest),
		''
	);

	const items = posts.map((post) => {
		const link = new URL(`/blog/${post.slug}`, origin).href;
		const lines = [
			'\t\t<item>',
			`\t\t\t<title>${escapeXml(post.title)}</title>`,
			`\t\t\t<link>${escapeXml(link)}</link>`,
			`\t\t\t<guid isPermaLink="true">${escapeXml(link)}</guid>`,
			`\t\t\t<pubDate>${pubDate(post.modified)}</pubDate>`,
			`\t\t\t<description>${escapeXml(summarise(post.description, post.html))}</description>`,
			...post.tags.map((tag) => `\t\t\t<category>${escapeXml(tag)}</category>`),
			'\t\t</item>'
		];
		return lines.join('\n');
	});

	const body = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
		'\t<channel>',
		`\t\t<title>${escapeXml(`${site.name} · ${t(locale, 'site.tagline')}`)}</title>`,
		`\t\t<link>${escapeXml(origin)}</link>`,
		`\t\t<description>${escapeXml(t(locale, 'site.description'))}</description>`,
		`\t\t<language>${locale}</language>`,
		...(newestModified ? [`\t\t<lastBuildDate>${pubDate(newestModified)}</lastBuildDate>`] : []),
		`\t\t<atom:link href="${escapeXml(self)}" rel="self" type="application/rss+xml" />`,
		...items,
		'\t</channel>',
		'</rss>',
		''
	].join('\n');

	return new Response(body, {
		headers: {
			'content-type': 'application/rss+xml; charset=utf-8',
			'cache-control': 'public, max-age=1800'
		}
	});
};
