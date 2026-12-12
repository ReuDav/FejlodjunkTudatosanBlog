/**
 * Old slug → current slug, for posts that moved and whose old link must keep
 * working. The blog route answers 301 to the new slug, so the old URL keeps its
 * value instead of dying on a 404.
 *
 * A post that only got a new file name does not need a line here: the route
 * finds that on its own. A deleted post belongs to the gone list in
 * `content/gone.json`, which the admin fills on its own.
 */
export const REDIRECTS: Record<string, string> = {
	// 'regi-cim': 'uj-cim'
};

/** The new slug for an old one, or undefined when there is no known move. */
export function redirectTarget(slug: string): string | undefined {
	// A plain lookup would answer for names like `constructor`.
	return Object.hasOwn(REDIRECTS, slug) ? REDIRECTS[slug] : undefined;
}
