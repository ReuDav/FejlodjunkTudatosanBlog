import { promises as fs } from 'node:fs';
import path from 'node:path';
import { slugify } from './posts';

/** Uploaded post images live outside the build, so they survive deploys. */
export const MEDIA_DIR = path.resolve(process.env.MEDIA_DIR ?? 'content/media');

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

export async function listImages(): Promise<StoredImage[]> {
	try {
		const entries = await fs.readdir(MEDIA_DIR, { withFileTypes: true });
		const images = await Promise.all(
			entries
				.filter((entry) => entry.isFile() && isImageName(entry.name))
				.map(async (entry) => {
					const stats = await fs.stat(path.join(MEDIA_DIR, entry.name));
					return { name: entry.name, url: `/media/${entry.name}`, size: stats.size, mtime: stats.mtimeMs };
				})
		);

		return images
			.sort((a, b) => b.mtime - a.mtime)
			.map(({ name, url, size }) => ({ name, url, size }));
	} catch {
		return [];
	}
}

export async function saveImage(file: File): Promise<string> {
	if (file.size > MAX_IMAGE_SIZE) {
		throw new Error('a kép nagyobb 8 MB-nál');
	}

	const ext = extensionOf(file.name);
	const base = slugify(path.basename(file.name, path.extname(file.name))) || 'kep';
	const name = `${base}-${Date.now().toString(36)}${ext}`;

	await fs.mkdir(MEDIA_DIR, { recursive: true });
	await fs.writeFile(path.join(MEDIA_DIR, name), Buffer.from(await file.arrayBuffer()));

	return name;
}

export async function deleteImage(name: string): Promise<boolean> {
	if (!isImageName(name)) return false;

	try {
		await fs.rm(path.join(MEDIA_DIR, name));
		return true;
	} catch {
		return false;
	}
}

export async function readImage(name: string): Promise<ArrayBuffer | null> {
	if (!isImageName(name)) return null;

	try {
		const data = await fs.readFile(path.join(MEDIA_DIR, name));
		const bytes = new Uint8Array(data.byteLength);
		bytes.set(data);
		return bytes.buffer;
	} catch {
		return null;
	}
}

export function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
