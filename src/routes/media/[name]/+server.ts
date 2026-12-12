import { error } from '@sveltejs/kit';
import { mimeFor, readImage } from '$lib/server/media';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const type = mimeFor(params.name);
	if (!type) error(404, 'Not found');

	const file = await readImage(params.name);
	if (!file) error(404, 'Not found');

	return new Response(file, {
		headers: {
			'content-type': type,
			// An upload gets a unique name (base + timestamp), so the bytes behind
			// a URL never change and a browser or CDN may keep them for a year.
			'cache-control': 'public, max-age=31536000, immutable',
			'x-content-type-options': 'nosniff'
		}
	});
};
