import { redirect } from '@sveltejs/kit';
import { isAuthConfigured, isLoggedIn } from '$lib/server/auth';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ url, cookies }) => {
	if (url.pathname === '/admin/login') {
		return { authed: false, configured: isAuthConfigured() };
	}

	if (!isLoggedIn(cookies)) {
		const next = encodeURIComponent(url.pathname + url.search);
		redirect(303, `/admin/login?next=${next}`);
	}

	return { authed: true, configured: isAuthConfigured() };
};
