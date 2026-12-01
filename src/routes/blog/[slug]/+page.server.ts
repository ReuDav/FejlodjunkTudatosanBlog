import { error } from '@sveltejs/kit';
import { getPost } from '$lib/server/posts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const result = await getPost(params.slug, locals.locale);

	if (!result) {
		error(404, 'Post not found');
	}

	return {
		post: result.post,
		fallback: result.post.lang !== locals.locale
	};
};
