import type { RequestHandler } from './$types';

// The crawler needs an absolute sitemap URL and the deployment origin is only
// known per request, so this answers on every domain the site serves.
export const GET: RequestHandler = ({ url }) =>
	new Response(`User-agent: *\nDisallow: /admin\nDisallow: /szerkesztes-helyben\n\nSitemap: ${url.origin}/sitemap.xml\n`, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
