import { DEFAULT_LOCALE, type Locale } from '.';

/**
 * Hungarian pages live on the bare paths, English pages under `/en`. These two
 * helpers are the only place that knows about the prefix, so a link or a
 * canonical URL is built the same way everywhere.
 */

/** `/en` at the start of a path, followed by a slash or the end. */
const PREFIX = /^\/en(?=\/|$)/;

/** Routes that belong to no language and must never take a prefix. */
const UNPREFIXED = ['/admin', '/media', '/robots.txt', '/sitemap.xml', '/szerkesztes-helyben'];

/** True for a path that is not part of the public, translated pages. */
function isUnprefixed(path: string): boolean {
	return UNPREFIXED.some((route) => path === route || path.startsWith(`${route}/`));
}

/** The language an incoming pathname belongs to. */
export function localeFromPath(pathname: string): Locale {
	return PREFIX.test(pathname) ? 'en' : DEFAULT_LOCALE;
}

/** The same path without its language prefix (`/en/blog` → `/blog`). */
export function stripLocale(pathname: string): string {
	const rest = pathname.replace(PREFIX, '');
	if (!rest) return '/';
	return rest.startsWith('/') ? rest : `/${rest}`;
}

/**
 * The path in the given language: `localePath('/blog', 'en')` is `/en/blog`,
 * while Hungarian keeps `/blog` and the home page stays `/` or `/en`.
 * A path that already carries a prefix is normalised first, so the helper can
 * be called with either form.
 */
export function localePath(pathname: string, locale: Locale): string {
	const base = stripLocale(pathname || '/');
	if (locale === DEFAULT_LOCALE || isUnprefixed(base)) return base;
	return base === '/' ? `/${locale}` : `/${locale}${base}`;
}
