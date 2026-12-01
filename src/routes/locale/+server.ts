import { redirect } from '@sveltejs/kit';
import { LOCALE_COOKIE, isLocale } from '$lib/i18n';
import { safeRedirect } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const form = await request.formData();
	const locale = form.get('locale');

	if (!isLocale(locale)) {
		redirect(303, safeRedirect(form.get('redirectTo')?.toString(), '/'));
	}

	cookies.set(LOCALE_COOKIE, locale, {
		path: '/',
		maxAge: 60 * 60 * 24 * 365,
		sameSite: 'lax',
		// Not a secret; must also work over plain HTTP on localhost.
		secure: false,
		httpOnly: false
	});

	redirect(303, safeRedirect(form.get('redirectTo')?.toString(), '/'));
};
