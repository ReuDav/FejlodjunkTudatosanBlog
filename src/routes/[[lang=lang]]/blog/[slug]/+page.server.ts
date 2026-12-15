import { error, redirect } from '@sveltejs/kit';
import { redirectTarget } from '$lib/data/postRedirects';
import { localeFromPath, localePath } from '$lib/i18n/paths';
import { isGoneSlug } from '$lib/server/gone';
import { getPost, renamedTo } from '$lib/server/posts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const result = await getPost(params.slug, locals.locale);

	if (!result) {
		// A moved post keeps its link through a 301; a removed one says 410, so
		// the search engine drops the URL sooner than it would after a 404.
		const target = redirectTarget(params.slug) ?? (await renamedTo(params.slug));

		if (target) redirect(301, localePath(`/blog/${target}`, localeFromPath(url.pathname)));
		if (await isGoneSlug(params.slug)) error(410, 'Ez a bejegyzés végleg törölve lett.');

		error(404, 'Post not found');
	}

	return {
		post: result.post,
		fallback: result.post.lang !== locals.locale,
		translations: result.available
	};
};
