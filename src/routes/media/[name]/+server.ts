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
			'cache-control': 'public, max-age=3600',
			'x-content-type-options': 'nosniff'
		}
	});
};
