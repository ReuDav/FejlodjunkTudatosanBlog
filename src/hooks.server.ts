import { redirect, type Handle } from '@sveltejs/kit';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from '$lib/i18n';

// Vercel functions have a read-only filesystem, so uploads cannot persist there.
// The admin stays available on the local Node server and is hidden on Vercel.
const READ_ONLY_HOST = process.env.VERCEL === '1';

export const handle: Handle = async ({ event, resolve }) => {
	if (READ_ONLY_HOST && event.url.pathname.startsWith('/admin')) {
		redirect(303, '/');
	}

	const stored = event.cookies.get(LOCALE_COOKIE);
	event.locals.locale = isLocale(stored) ? stored : DEFAULT_LOCALE;

	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', event.locals.locale)
	});
};
