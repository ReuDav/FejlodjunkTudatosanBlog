import { getPostsForLocale } from '$lib/server/posts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const posts = await getPostsForLocale(locals.locale);

	return { posts, total: posts.length };
};
