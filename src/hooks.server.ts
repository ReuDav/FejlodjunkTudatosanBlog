import { redirect, type Handle } from '@sveltejs/kit';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from '$lib/i18n';
import { isLoggedIn } from '$lib/server/auth';

// Vercel functions have a read-only filesystem, so uploads cannot persist there.
// The admin stays available on the local Node server; on Vercel the explanation
// page says so instead of bouncing the visitor back to the homepage.
const READ_ONLY_HOST = process.env.VERCEL === '1';
const ADMIN_UNAVAILABLE_PAGE = '/szerkesztes-helyben';

export const handle: Handle = async ({ event, resolve }) => {
	if (READ_ONLY_HOST && event.url.pathname.startsWith('/admin')) {
		redirect(303, ADMIN_UNAVAILABLE_PAGE);
	}

	// Layout loads do not run for form actions, so admin writes are gated here
	// too. It is a safety net for any action that forgets its own check.
	const isAdminWrite =
		event.request.method === 'POST' &&
		event.url.pathname.startsWith('/admin') &&
		event.url.pathname !== '/admin/login';

	if (isAdminWrite && !isLoggedIn(event.cookies)) {
		redirect(303, '/admin/login');
	}

	const stored = event.cookies.get(LOCALE_COOKIE);
	event.locals.locale = isLocale(stored) ? stored : DEFAULT_LOCALE;

	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', event.locals.locale)
	});
};
