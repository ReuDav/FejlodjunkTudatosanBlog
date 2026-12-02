import { promises as fs } from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import type { LocalisedPost, Post, PostGroup, PostLang, PostMeta } from '$lib/types';

export type { LocalisedPost, Post, PostGroup, PostLang, PostMeta };

const POSTS_DIR = path.resolve(process.env.CONTENT_DIR ?? 'content/posts');
const FILE_PATTERN = /^(?<slug>.+)\.(?<lang>hu|en)\.(?<ext>md|markdown|txt)$/i;

/**
 * The posts that are committed to the repository, embedded at build time.
 * Serverless hosts (Vercel) have no content directory to read, so they serve
 * these copies. Locally the filesystem stays the source of truth, which keeps
 * a freshly uploaded post visible immediately.
 */
const BUNDLED = import.meta.glob('/content/posts/*.{md,markdown,txt}', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

function bundledFor(file: string): string | undefined {
	return BUNDLED[`/content/posts/${file}`];
}

function bundledFiles(): string[] {
	return Object.keys(BUNDLED).map((key) => key.slice(key.lastIndexOf('/') + 1));
}

marked.setOptions({ gfm: true, breaks: false });

/**
 * Rendering happens on every list request, so the HTML is cached per file
 * revision. Marked slows down badly on some inputs (long emphasis runs), which
 * would otherwise let one post stall every page view.
 */
const RENDER_CACHE_LIMIT = 200;
const renderCache = new Map<string, string>();

/** Above this a document is rejected at upload time instead of on each request. */
const RENDER_BUDGET_MS = 1500;

const HTML_ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
};

function escapeHtml(value: string): string {
	return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

async function renderHtml(key: string, body: string): Promise<string> {
	const cached = renderCache.get(key);
	if (cached !== undefined) return cached;

	let html: string;
	try {
		html = await marked.parse(body, { async: true });
	} catch (error) {
		// Deeply nested lists and quotes can exhaust the parser; show the source
		// instead of failing the whole page.
		console.error('Markdown render failed', error);
		html = `<pre>${escapeHtml(body)}</pre>`;
	}

	if (renderCache.size >= RENDER_CACHE_LIMIT) renderCache.clear();
	renderCache.set(key, html);

	return html;
}

/** Reject documents that marked needs too long to render (a cheap DoS vector). */
export async function exceedsRenderBudget(body: string): Promise<boolean> {
	const started = performance.now();

	try {
		await marked.parse(body, { async: true });
	} catch {
		return true;
	}

	return performance.now() - started > RENDER_BUDGET_MS;
}

/* ----------------------------- frontmatter ----------------------------- */

type Frontmatter = Record<string, string>;

function splitFrontmatter(raw: string): { data: Frontmatter; body: string } {
	const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

	if (!text.startsWith('---')) return { data: {}, body: text };

	const end = text.indexOf('\n---', 3);
	if (end === -1) return { data: {}, body: text };

	const header = text.slice(3, end);
	const body = text.slice(end + 4).replace(/^\n+/, '');
	const data: Frontmatter = {};

	for (const line of header.split('\n')) {
		const match = line.match(/^\s*([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
		if (!match) continue;

		let value = match[2].trim();
		if (
			(value.startsWith('"') && value.endsWith('"')) ||
			(value.startsWith("'") && value.endsWith("'"))
		) {
			value = value.slice(1, -1);
		}

		data[match[1].toLowerCase()] = value;
	}

	return { data, body };
}

function parseTags(value: string | undefined): string[] {
	if (!value) return [];
	return value
		.replace(/^\[|\]$/g, '')
		.split(',')
		.map((tag) => tag.trim().replace(/^["']|["']$/g, ''))
		.filter(Boolean);
}

function normaliseDate(value: string | undefined, fallback: Date): string {
	if (value) {
		const iso = value.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
		if (iso) {
			const [, year, month, day] = iso;
			return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
		}

		const parsed = new Date(value);
		if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
	}

	return fallback.toISOString().slice(0, 10);
}

function firstHeading(body: string): string | undefined {
	const match = body.match(/^\s{0,3}#\s+(.+)$/m);
	return match ? match[1].trim() : undefined;
}

export function slugify(input: string): string {
	return input
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 70)
		.replace(/-+$/g, '');
}

function titleFromSlug(slug: string): string {
	return slug
		.split('-')
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}

function countMinutes(body: string): number {
	const words = body.trim().split(/\s+/).filter(Boolean).length;
	return Math.max(1, Math.round(words / 200));
}

/* ------------------------------- reading ------------------------------- */

async function readPost(file: string): Promise<Post | null> {
	const match = path.basename(file).match(FILE_PATTERN);
	if (!match?.groups) return null;

	const slug = match.groups.slug;
	const lang = match.groups.lang.toLowerCase() as PostLang;
	const fullPath = path.join(POSTS_DIR, file);

	let raw: string | undefined;
	let modified = new Date();
	let revision = 'bundled';

	try {
		const [contents, stats] = await Promise.all([
			fs.readFile(fullPath, 'utf8'),
			fs.stat(fullPath)
		]);
		raw = contents;
		modified = stats.mtime;
		revision = `${stats.mtimeMs}:${stats.size}`;
	} catch {
		raw = bundledFor(file);
	}

	if (!raw) return null;

	const { data, body } = splitFrontmatter(raw);
	const title = data.title || firstHeading(body) || titleFromSlug(slug);
	const description = data.description ?? '';
	const date = normaliseDate(data.date, modified);

	return {
		slug: data.slug ? slugify(data.slug) : slug,
		lang,
		title,
		description,
		date,
		tags: parseTags(data.tags),
		minutes: countMinutes(body),
		file,
		html: await renderHtml(`${file}:${revision}`, body)
	};
}

async function listFiles(): Promise<string[]> {
	try {
		const entries = await fs.readdir(POSTS_DIR, { withFileTypes: true });
		return entries
			.filter((entry) => entry.isFile() && FILE_PATTERN.test(entry.name))
			.map((entry) => entry.name);
	} catch {
		// Serverless hosts ship no content directory; use the build-time copies.
		return bundledFiles();
	}
}

/** Every post in both languages, newest first. */
export async function getAllPosts(): Promise<Post[]> {
	const files = await listFiles();
	const posts = await Promise.all(files.map((file) => readPost(file)));

	return posts
		.filter((post): post is Post => post !== null)
		.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

/** Posts grouped by slug so a translated pair shows up as one entry. */
export async function getPostGroups(): Promise<PostGroup[]> {
	const posts = await getAllPosts();
	const groups = new Map<string, PostGroup>();

	for (const post of posts) {
		const group = groups.get(post.slug) ?? { slug: post.slug, posts: {} };
		group.posts[post.lang] = post;
		groups.set(post.slug, group);
	}

	return [...groups.values()].sort((a, b) => {
		const dateA = newestDate(a);
		const dateB = newestDate(b);
		return dateB.localeCompare(dateA);
	});
}

function newestDate(group: PostGroup): string {
	return Object.values(group.posts)
		.map((post) => post?.date ?? '')
		.reduce((latest, date) => (date > latest ? date : latest), '');
}

/** Newest-first list in the requested language, falling back per post. */
export async function getPostsForLocale(locale: PostLang): Promise<LocalisedPost[]> {
	const groups = await getPostGroups();
	const fallbackLang: PostLang = locale === 'hu' ? 'en' : 'hu';

	const items: LocalisedPost[] = [];

	for (const group of groups) {
		const exact = group.posts[locale];
		if (exact) {
			items.push({ post: exact, fallback: false });
			continue;
		}

		const other = group.posts[fallbackLang];
		if (other) items.push({ post: other, fallback: true });
	}

	return items;
}

export async function getPost(
	slug: string,
	locale: PostLang
): Promise<{ post: Post; requested: PostLang } | null> {
	const posts = await getAllPosts();
	const forSlug = posts.filter((post) => post.slug === slug);
	if (forSlug.length === 0) return null;

	const exact = forSlug.find((post) => post.lang === locale);
	if (exact) return { post: exact, requested: locale };

	const other = forSlug[0];
	return { post: other, requested: locale };
}

/* ------------------------------- writing ------------------------------- */

export type SaveInput = {
	slug: string;
	lang: PostLang;
	title: string;
	description?: string;
	date?: string;
	tags?: string[];
	body: string;
};

export async function savePost(input: SaveInput): Promise<string> {
	await fs.mkdir(POSTS_DIR, { recursive: true });

	const slug = slugify(input.slug) || slugify(input.title) || `bejegyzes-${Date.now()}`;
	const fileName = `${slug}.${input.lang}.md`;
	const frontmatter = [
		'---',
		`title: ${JSON.stringify(input.title)}`,
		...(input.description ? [`description: ${JSON.stringify(input.description)}`] : []),
		`date: ${normaliseDate(input.date, new Date())}`,
		...(input.tags?.length ? [`tags: [${input.tags.join(', ')}]`] : []),
		'---',
		''
	].join('\n');

	const target = path.join(POSTS_DIR, fileName);
	const temp = `${target}.tmp`;
	await fs.writeFile(temp, `${frontmatter}\n${input.body.trim()}\n`, 'utf8');
	await fs.rename(temp, target);

	// Remove same slug/kind files with other extensions so a re-upload replaces them.
	for (const extension of ['txt', 'markdown']) {
		await fs.rm(path.join(POSTS_DIR, `${slug}.${input.lang}.${extension}`), { force: true });
	}

	return fileName;
}

/** Delete one language of a post, or every file of the slug. */
export async function deletePost(slug: string, lang?: PostLang): Promise<number> {
	const files = await listFiles();
	let removed = 0;

	for (const file of files) {
		const match = file.match(FILE_PATTERN);
		if (!match?.groups) continue;
		if (match.groups.slug !== slug) continue;
		if (lang && match.groups.lang.toLowerCase() !== lang) continue;

		await fs.rm(path.join(POSTS_DIR, file), { force: true });
		removed += 1;
	}

	return removed;
}

/** Parse an uploaded .md/.txt file into the fields the form expects. */
export function parseUploadedPost(
	fileName: string,
	raw: string
): { lang?: PostLang; slug?: string; title?: string; description?: string; date?: string; tags: string[]; body: string } {
	const { data, body } = splitFrontmatter(raw);

	const nameWithoutExt = fileName.replace(/\.(md|markdown|txt)$/i, '');
	const langSuffix = nameWithoutExt.match(/^(?<base>.+)\.(?<lang>hu|en)$/i);

	const explicitLang = data.lang?.toLowerCase();
	const lang = (explicitLang === 'hu' || explicitLang === 'en'
		? explicitLang
		: langSuffix?.groups?.lang.toLowerCase()) as PostLang | undefined;

	const baseName = langSuffix?.groups?.base ?? nameWithoutExt;
	const title = data.title || firstHeading(body) || titleFromSlug(baseName);

	return {
		lang,
		slug: data.slug ? slugify(data.slug) : slugify(baseName || title),
		title,
		description: data.description,
		date: data.date,
		tags: parseTags(data.tags),
		body
	};
}
