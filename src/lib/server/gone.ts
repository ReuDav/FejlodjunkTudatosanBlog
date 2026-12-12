import { promises as fs } from 'node:fs';
import path from 'node:path';
import { env } from '$env/dynamic/private';

/**
 * Slugs of posts that the admin deleted. Their old link answers 410 instead of
 * 404, so a search engine drops a URL that is not coming back.
 *
 * The list is a small JSON file next to the posts. `markGone` appends to it, so
 * a deletion survives a restart, and the file can be committed like the posts.
 * A serverless host has a read-only disk: the copy that the build embedded still
 * answers 410, and a new deletion is kept in memory for the life of the instance
 * instead of failing the request.
 */
export const GONE_FILE = path.resolve(env.CONTENT_DIR ?? 'content/posts', '..', 'gone.json');

// The deployed bundle carries its own copy of the list.
const BUNDLED = import.meta.glob('/content/gone.json', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

/** The slug alphabet of the file names, so a stray value cannot reach the file. */
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/;

function parseList(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.filter(
		(item): item is string => typeof item === 'string' && SLUG_PATTERN.test(item)
	);
}

function bundledSlugs(): string[] {
	const raw = Object.values(BUNDLED)[0];
	if (!raw) return [];

	try {
		return parseList(JSON.parse(raw));
	} catch {
		return [];
	}
}

async function readDisk(): Promise<string[] | null> {
	try {
		return parseList(JSON.parse(await fs.readFile(GONE_FILE, 'utf8')));
	} catch {
		// No file yet, or no readable disk on this host.
		return null;
	}
}

/** Deletions that a read-only disk could not store. */
const remembered = new Set<string>();

/** Every slug that is gone for good. */
export async function goneSlugs(): Promise<Set<string>> {
	const stored = (await readDisk()) ?? bundledSlugs();
	return new Set([...stored, ...remembered]);
}

export async function isGoneSlug(slug: string): Promise<boolean> {
	return (await goneSlugs()).has(slug);
}

/**
 * Record a slug as permanently gone. The slug is in memory at once, and the
 * file write is skipped quietly when the disk refuses it, so the admin delete
 * still succeeds on a read-only host.
 */
export async function markGone(slug: string): Promise<void> {
	if (!SLUG_PATTERN.test(slug)) return;

	remembered.add(slug);

	const stored = (await readDisk()) ?? bundledSlugs();
	if (stored.includes(slug)) return;

	const next = [...new Set([...stored, slug])].sort();

	try {
		await fs.mkdir(path.dirname(GONE_FILE), { recursive: true });
		const temp = `${GONE_FILE}.tmp`;
		await fs.writeFile(temp, `${JSON.stringify(next, null, '\t')}\n`, 'utf8');
		await fs.rename(temp, GONE_FILE);
	} catch {
		// Vercel mounts a read-only filesystem: the memory copy answers until the
		// instance is replaced. Commit the file to make the entry permanent.
		console.warn(`gone list: ${GONE_FILE} is not writable, keeping ${slug} in memory`);
	}
}
