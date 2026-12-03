import { promises as fs } from 'node:fs';
import path from 'node:path';
import { env } from '$env/dynamic/private';
import { slugify } from './posts';
import {
	deleteRemoteImage,
	listRemoteImages,
	readRemoteImage,
	remoteConfigured,
	saveRemoteImage
} from './blogApi';

/**
 * Uploaded post images live outside the build, so they survive deploys.
 * Like the other server settings, MEDIA_DIR from .env comes through
 * $env/dynamic/private rather than process.env in development.
 */
export const MEDIA_DIR = path.resolve(env.MEDIA_DIR ?? 'content/media');

export const MAX_IMAGE_SIZE = 8 * 1024 * 1024;

/** Only raster formats: SVG can carry script and is deliberately not accepted. */
const MIME_BY_EXT: Record<string, string> = {
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.webp': 'image/webp',
	'.gif': 'image/gif',
	'.avif': 'image/avif'
};

export const IMAGE_EXTENSIONS = Object.keys(MIME_BY_EXT);

export type StoredImage = {
	name: string;
	url: string;
	size: number;
};

export function mimeFor(name: string): string | undefined {
	return MIME_BY_EXT[path.extname(name).toLowerCase()];
}

/** A safe name is a bare file name with a known image extension. */
export function isImageName(name: string): boolean {
	if (!name || name !== path.basename(name) || name.startsWith('.')) return false;
	if (name.includes('/') || name.includes('\\') || name.includes('\0')) return false;
	return Boolean(mimeFor(name));
}

function extensionOf(fileName: string): string {
	const ext = path.extname(fileName).toLowerCase();
	if (!MIME_BY_EXT[ext]) {
		throw new Error(`csak ${IMAGE_EXTENSIONS.map((item) => item.slice(1)).join(', ')} kép tölthető fel`);
	}
	return ext;
}

async function listLocalImages(): Promise<StoredImage[]> {
	try {
		const entries = await fs.readdir(MEDIA_DIR, { withFileTypes: true });
		const images = await Promise.all(
			entries
				.filter((entry) => entry.isFile() && isImageName(entry.name))
				.map(async (entry) => {
					const stats = await fs.stat(path.join(MEDIA_DIR, entry.name));
					return {
						name: entry.name,
						url: `/media/${entry.name}`,
						size: stats.size,
						mtime: stats.mtimeMs
					};
				})
		);

		return images
			.sort((a, b) => b.mtime - a.mtime)
			.map(({ name, url, size }) => ({ name, url, size }));
	} catch {
		return [];
	}
}

/**
 * The gallery: the API copy is what a serverless host can serve, the disk copy
 * keeps a machine without the API working. The local copy wins when both exist.
 */
export async function listImages(): Promise<StoredImage[]> {
	const [local, remote] = await Promise.all([listLocalImages(), listRemoteImages()]);

	const byName = new Map<string, StoredImage>();
	for (const image of local) byName.set(image.name, image);
	for (const image of remote ?? []) {
		if (!isImageName(image.name)) continue;
		byName.set(image.name, {
			name: image.name,
			url: `/media/${image.name}`,
			size: Number(image.size) || 0
		});
	}

	return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveImage(file: File): Promise<string> {
	if (file.size > MAX_IMAGE_SIZE) {
		throw new Error('a kép nagyobb 8 MB-nál');
	}

	const ext = extensionOf(file.name);
	const base = slugify(path.basename(file.name, path.extname(file.name))) || 'kep';
	const name = `${base}-${Date.now().toString(36)}${ext}`;
	const data = await file.arrayBuffer();

	if (remoteConfigured()) {
		await saveRemoteImage(name, data, mimeFor(name) ?? 'application/octet-stream');
	}

	// A local copy keeps dev uploads next to the posts; on Vercel the write
	// fails quietly because the API copy above is the one that matters.
	try {
		await fs.mkdir(MEDIA_DIR, { recursive: true });
		await fs.writeFile(path.join(MEDIA_DIR, name), Buffer.from(data));
	} catch (error) {
		if (!remoteConfigured()) throw error;
	}

	return name;
}

export async function deleteImage(name: string): Promise<boolean> {
	if (!isImageName(name)) return false;

	let removed = false;

	if (remoteConfigured()) {
		try {
			removed = (await deleteRemoteImage(name)) > 0;
		} catch (error) {
			console.error('blog API: a kép törlése nem sikerült', error);
		}
	}

	try {
		await fs.rm(path.join(MEDIA_DIR, name));
		removed = true;
	} catch {
		// The serverless host keeps no media directory.
	}

	return removed;
}

export async function readImage(name: string): Promise<ArrayBuffer | null> {
	if (!isImageName(name)) return null;

	try {
		const data = await fs.readFile(path.join(MEDIA_DIR, name));
		const bytes = new Uint8Array(data.byteLength);
		bytes.set(data);
		return bytes.buffer;
	} catch {
		// A serverless host has no media directory; the API holds the upload.
		const remote = await readRemoteImage(name);
		return remote?.body ?? null;
	}
}

export function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
