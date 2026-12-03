import { env } from '$env/dynamic/private';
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

// In development the values come from .env, which SvelteKit exposes through
// $env/dynamic/private rather than process.env; on Vercel they are the runtime env.
const BASE = (env.BLOG_API_URL ?? '').replace(/\/+$/, '');
const TOKEN = env.BLOG_API_TOKEN ?? '';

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
		headers: {
			authorization: `Bearer ${TOKEN}`,
			'content-type': 'application/json',
			...(init.headers as Record<string, string> | undefined)
		},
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

export type RemoteImage = {
	name: string;
	size: number;
	updatedAt?: string;
};

let imageCache: { at: number; images: RemoteImage[] | null } | null = null;

/** The stored images, or null when the API is unreachable. */
export async function listRemoteImages(): Promise<RemoteImage[] | null> {
	if (!remoteConfigured()) return null;

	const now = Date.now();
	const ttl = imageCache?.images ? CACHE_TTL_MS : FAILURE_TTL_MS;
	if (imageCache && now - imageCache.at < ttl) return imageCache.images;

	try {
		const res = await request('/images', { method: 'GET' }, READ_TIMEOUT_MS);
		if (!res.ok) throw new Error(`API ${res.status}`);

		const data = (await res.json()) as { images?: RemoteImage[] };
		imageCache = { at: now, images: Array.isArray(data.images) ? data.images : [] };
		return imageCache.images;
	} catch (error) {
		console.error('blog API: a képlista nem érhető el', error);
		imageCache = { at: now, images: null };
		return null;
	}
}

/** The image is the request body; the API stores it on its volume. */
export async function saveRemoteImage(
	name: string,
	data: ArrayBuffer,
	type: string
): Promise<void> {
	const res = await request(
		`/images/${encodeURIComponent(name)}`,
		{ method: 'PUT', body: data, headers: { 'content-type': type } },
		WRITE_TIMEOUT_MS
	);

	if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);

	imageCache = null;
}

export async function deleteRemoteImage(name: string): Promise<number> {
	const res = await request(
		`/images/${encodeURIComponent(name)}`,
		{ method: 'DELETE' },
		WRITE_TIMEOUT_MS
	);

	if (!res.ok) throw new Error(`API ${res.status}`);

	const data = (await res.json()) as { removed?: number };
	imageCache = null;

	return Number(data.removed ?? 0);
}

/** A stored image's bytes and type, or null when it is not there. */
export async function readRemoteImage(
	name: string
): Promise<{ body: ArrayBuffer; type: string } | null> {
	if (!remoteConfigured()) return null;

	try {
		const res = await request(
			`/images/${encodeURIComponent(name)}`,
			{ method: 'GET' },
			READ_TIMEOUT_MS
		);

		if (res.status === 404) return null;
		if (!res.ok) throw new Error(`API ${res.status}`);

		const type = res.headers.get('content-type') ?? 'application/octet-stream';
		return { body: await res.arrayBuffer(), type };
	} catch (error) {
		console.error('blog API: a kép nem érhető el', error);
		return null;
	}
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
