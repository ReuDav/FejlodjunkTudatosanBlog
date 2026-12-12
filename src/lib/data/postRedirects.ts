/**
 * URL bookkeeping for posts that moved or are gone. The blog route reads these
 * lists only when the requested slug has no post.
 *
 * `REDIRECTS`: old slug → current slug. Add a line when a published post gets a
 * new slug, so the old link keeps its value through a 301 instead of dying on a
 * 404.
 *
 * `GONE`: slugs that were published once and are removed for good. They answer
 * 410, which tells the search engine the page is not coming back, and it drops
 * the URL sooner than it would after a 404. A post that the admin deletes is
 * added to this list on its own: `content/gone.json` (see `server/gone.ts`).
 */
export const REDIRECTS: Record<string, string> = {
	// 'regi-cim': 'uj-cim'
};

export const GONE: string[] = [
	// 'torolt-bejegyzes'
];

/** The new slug for an old one, or undefined when there is no known move. */
export function redirectTarget(slug: string): string | undefined {
	if (!Object.hasOwn(REDIRECTS, slug)) return undefined;
	return REDIRECTS[slug];
}

/** True when the slug was published once and is permanently removed. */
export function isGone(slug: string): boolean {
	return GONE.includes(slug);
}
