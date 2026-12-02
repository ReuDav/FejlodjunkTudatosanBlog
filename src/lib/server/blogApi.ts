import type { PostLang } from '$lib/types';

export type RemotePost = {
	slug: string;
	lang: PostLang;
	title: string;
	description: string;
	date: string;
	tags: string[];
	body: string;
	updatedAt?: string;
};

export type RemotePostInput = {
	slug: string;
	lang: PostLang;
	title: string;
	description?: string;
	date?: string;
	tags?: string[];
	body: string;
};

const BASE = (process.env.BLOG_API_URL ?? '').replace(/\/+$/, '');
const TOKEN = process.env.BLOG_API_TOKEN ?? '';

/**
 * Page loads must not stall on the API's cold start, a save can wait for it.
 * Results are cached briefly so a sleeping service costs one slow request,
 * not one per visit.
 */
const READ_TIMEOUT_MS = 4000;
const WRITE_TIMEOUT_MS = 20000;
const CACHE_TTL_MS = 60_000;
const FAILURE_TTL_MS = 30_000;

let cache: { at: number; posts: RemotePost[] | null } | null = null;

export function remoteConfigured(): boolean {
	return Boolean(BASE && TOKEN);
}

async function request(path: string, init: RequestInit, timeoutMs: number): Promise<Response> {
	return fetch(`${BASE}${path}`, {
		...init,
		headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
		signal: AbortSignal.timeout(timeoutMs)
	});
}

/** Every stored post, body included, or null when the API is unreachable. */
export async function listRemotePosts(): Promise<RemotePost[] | null> {
	if (!remoteConfigured()) return null;

	const now = Date.now();
	const ttl = cache?.posts ? CACHE_TTL_MS : FAILURE_TTL_MS;
	if (cache && now - cache.at < ttl) return cache.posts;

	try {
		const res = await request('/posts', { method: 'GET' }, READ_TIMEOUT_MS);
		if (!res.ok) throw new Error(`API ${res.status}`);

		const data = (await res.json()) as { posts?: RemotePost[] };
		cache = { at: now, posts: Array.isArray(data.posts) ? data.posts : [] };
		return cache.posts;
	} catch (error) {
		console.error(
			'blog API: a bejegyzéslista nem érhető el, a beépített példányokat használom',
			error
		);
		cache = { at: now, posts: null };
		return null;
	}
}

export async function saveRemotePost(input: RemotePostInput): Promise<void> {
	const res = await request(
		`/posts/${encodeURIComponent(input.slug)}`,
		{ method: 'PUT', body: JSON.stringify(input) },
		WRITE_TIMEOUT_MS
	);

	if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);

	cache = null;
}

/** How many language versions the API removed. */
export async function deleteRemotePost(slug: string, lang?: PostLang): Promise<number> {
	const query = lang ? `?lang=${lang}` : '';
	const res = await request(
		`/posts/${encodeURIComponent(slug)}${query}`,
		{ method: 'DELETE' },
		WRITE_TIMEOUT_MS
	);

	if (!res.ok) throw new Error(`API ${res.status}`);

	const data = (await res.json()) as { removed?: number };
	cache = null;

	return Number(data.removed ?? 0);
}
