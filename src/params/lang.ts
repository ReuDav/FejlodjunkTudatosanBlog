import type { ParamMatcher } from '@sveltejs/kit';

/**
 * The public pages sit under an optional `[[lang=lang]]` segment. Hungarian
 * keeps the bare URLs and only English takes a prefix, so this matcher lets the
 * string `en` through and nothing else. A first segment such as `/admin` or a
 * typo is then a normal route (or a 404), never a language prefix.
 *
 * A future `/hu` prefix needs one more accepted value here.
 */
export const match: ParamMatcher = (param) => param === 'en';
