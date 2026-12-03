/**
 * Server-side validation for everything the admin sends. The form is not a
 * trust boundary: actions can be called directly, so every field is checked
 * and clamped here instead of relying on the input elements.
 */

/** Upper bounds for the text a post can carry; the upload limit is 1 MB. */
export const MAX_TITLE_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 500;
export const MAX_TAG_LENGTH = 40;
export const MAX_TAGS = 12;
export const MAX_BODY_LENGTH = 1_000_000;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Keeps \t, \n and \r (markdown needs them) and drops the rest.
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Slugs become file names, so only the alphabet slugify() produces is allowed. */
export function isValidSlug(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0 && SLUG_PATTERN.test(value);
}

/** Trim, drop control characters and cap the length of a free-text field. */
export function text(value: unknown, maxLength: number): string {
	if (typeof value !== 'string') return '';
	return value.replace(CONTROL_CHARS, '').trim().slice(0, maxLength);
}

export function cleanTags(value: unknown): string[] {
	if (!Array.isArray(value)) return [];

	return value
		.filter((tag): tag is string => typeof tag === 'string')
		.map((tag) => text(tag, MAX_TAG_LENGTH))
		.filter(Boolean)
		.slice(0, MAX_TAGS);
}
