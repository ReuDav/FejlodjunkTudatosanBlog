import type { Handle } from '@sveltejs/kit';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from '$lib/i18n';

export const handle: Handle = async ({ event, resolve }) => {
	const stored = event.cookies.get(LOCALE_COOKIE);
	event.locals.locale = isLocale(stored) ? stored : DEFAULT_LOCALE;

	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', event.locals.locale)
	});
};
