import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT ?? 3000);
const DATA_DIR = process.env.DATA_DIR ?? '/data';
const POSTS_DIR = path.join(DATA_DIR, 'posts');
const API_TOKEN = process.env.API_TOKEN ?? '';
const MAX_POSTS = 1000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
const LANGS = new Set(['hu', 'en']);
const FILE_RE = /^(?<slug>[a-z0-9][a-z0-9-]{0,79})\.(?<lang>hu|en)\.json$/;

if (API_TOKEN.length < 24) {
	console.error('API_TOKEN hiányzik vagy rövid (legalább 24 karakter kell).');
	process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: MAX_BODY_BYTES }));

// --- hitelesítés: Bearer token, időzítés-biztos összehasonlítás, hibás próbák lassítása
const FAIL_WINDOW_MS = 10 * 60 * 1000;
const FAIL_LIMIT = 10;
const failures = new Map();

function clientKey(req) {
	return req.ip ?? 'unknown';
}

function throttled(req) {
	const entry = failures.get(clientKey(req));
	if (!entry) return false;
	if (Date.now() - entry.first > FAIL_WINDOW_MS) {
		failures.delete(clientKey(req));
		return false;
	}
	return entry.count >= FAIL_LIMIT;
}

function noteFailure(req) {
	const key = clientKey(req);
	const entry = failures.get(key);
	if (!entry || Date.now() - entry.first > FAIL_WINDOW_MS) {
		failures.set(key, { first: Date.now(), count: 1 });
	} else {
		entry.count += 1;
	}
}

function sameToken(a, b) {
	const left = Buffer.from(a);
	const right = Buffer.from(b);
	return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function requireToken(req, res, next) {
	if (throttled(req)) return res.status(429).json({ error: 'túl sok próbálkozás' });
	const header = req.get('authorization') ?? '';
	const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
	if (!token || !sameToken(token, API_TOKEN)) {
		noteFailure(req);
		return res.status(401).json({ error: 'hitelesítés szükséges' });
	}
	failures.delete(clientKey(req));
	next();
}

// --- tárolás: egy JSON fájl nyelvenként, /data/posts/<slug>.<lang>.json
function postFile(slug, lang) {
	return path.join(POSTS_DIR, `${slug}.${lang}.json`);
}

async function readPost(slug, lang) {
	try {
		return JSON.parse(await fs.readFile(postFile(slug, lang), 'utf8'));
	} catch (err) {
		if (err.code === 'ENOENT') return null;
		throw err;
	}
}

async function writePost(post) {
	const target = postFile(post.slug, post.lang);
	const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
	const payload = JSON.stringify(post, null, 2);
	await fs.writeFile(tmp, payload, { encoding: 'utf8', mode: 0o600 });
	await fs.rename(tmp, target);
}

async function listPosts() {
	const names = await fs.readdir(POSTS_DIR).catch(() => []);
	const posts = [];

	for (const name of names) {
		const match = name.match(FILE_RE);
		if (!match?.groups) continue;

		const post = await readPost(match.groups.slug, match.groups.lang).catch(() => null);
		if (post) posts.push(post);
	}

	return posts.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

function parseLang(value) {
	if (value === undefined) return { lang: undefined, error: null };
	if (typeof value !== 'string' || !LANGS.has(value)) {
		return { lang: undefined, error: 'lang: hu vagy en' };
	}
	return { lang: value, error: null };
}

function validate(input) {
	if (!input || typeof input !== 'object') return 'JSON törzs kell';

	const { title, lang, date, description, tags, body } = input;

	if (typeof title !== 'string' || title.trim().length < 3 || title.length > 200) {
		return 'title: 3–200 karakter';
	}
	if (typeof lang !== 'string' || !LANGS.has(lang)) return 'lang: hu vagy en';
	if (date !== undefined && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
		return 'date: YYYY-MM-DD';
	}
	if (description !== undefined && (typeof description !== 'string' || description.length > 500)) {
		return 'description: max 500 karakter';
	}
	if (
		tags !== undefined &&
		(!Array.isArray(tags) ||
			tags.length > 20 ||
			tags.some((tag) => typeof tag !== 'string' || tag.length > 40))
	) {
		return 'tags: max 20 rövid címke';
	}
	if (typeof body !== 'string' || body.trim().length < 1 || body.length > 200000) {
		return 'body: 1–200 000 karakter';
	}

	return null;
}

// --- végpontok
app.get('/health', (_req, res) => res.json({ ok: true }));

app.get('/posts', requireToken, async (_req, res, next) => {
	try {
		res.json({ posts: await listPosts() });
	} catch (err) {
		next(err);
	}
});

app.get('/posts/:slug', requireToken, async (req, res, next) => {
	try {
		const slug = req.params.slug;
		if (!SLUG_RE.test(slug)) return res.status(400).json({ error: 'érvénytelen slug' });

		const { lang, error } = parseLang(req.query.lang);
		if (error) return res.status(400).json({ error });

		if (lang) {
			const post = await readPost(slug, lang);
			if (!post) return res.status(404).json({ error: 'nincs ilyen bejegyzés' });
			return res.json(post);
		}

		const posts = (await listPosts()).filter((post) => post.slug === slug);
		if (posts.length === 0) return res.status(404).json({ error: 'nincs ilyen bejegyzés' });
		res.json(posts);
	} catch (err) {
		next(err);
	}
});

app.put('/posts/:slug', requireToken, async (req, res, next) => {
	try {
		const slug = req.params.slug;
		if (!SLUG_RE.test(slug)) return res.status(400).json({ error: 'érvénytelen slug' });

		const problem = validate(req.body);
		if (problem) return res.status(400).json({ error: problem });

		const existing = await readPost(slug, req.body.lang);
		if (!existing && (await listPosts()).length >= MAX_POSTS) {
			return res.status(409).json({ error: `legfeljebb ${MAX_POSTS} bejegyzés` });
		}

		const now = new Date().toISOString();
		const post = {
			slug,
			lang: req.body.lang,
			title: req.body.title.trim(),
			description: (req.body.description ?? '').trim(),
			date: req.body.date ?? now.slice(0, 10),
			tags: (req.body.tags ?? []).map((tag) => tag.trim()).filter(Boolean),
			body: req.body.body,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now
		};

		await writePost(post);
		res.status(existing ? 200 : 201).json(post);
	} catch (err) {
		next(err);
	}
});

app.delete('/posts/:slug', requireToken, async (req, res, next) => {
	try {
		const slug = req.params.slug;
		if (!SLUG_RE.test(slug)) return res.status(400).json({ error: 'érvénytelen slug' });

		const { lang, error } = parseLang(req.query.lang);
		if (error) return res.status(400).json({ error });

		let removed = 0;
		for (const code of lang ? [lang] : [...LANGS]) {
			try {
				await fs.unlink(postFile(slug, code));
				removed += 1;
			} catch (err) {
				if (err.code !== 'ENOENT') throw err;
			}
		}

		res.json({ removed });
	} catch (err) {
		next(err);
	}
});

app.use((err, _req, res, _next) => {
	if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'túl nagy kérés' });
	if (err instanceof SyntaxError) return res.status(400).json({ error: 'hibás JSON' });
	console.error(err);
	res.status(500).json({ error: 'szerverhiba' });
});

await fs.mkdir(POSTS_DIR, { recursive: true });
const server = app.listen(PORT, '0.0.0.0', () => {
	console.log(`API fut a :${PORT} porton, tároló: ${POSTS_DIR}`);
});

for (const signal of ['SIGTERM', 'SIGINT']) {
	process.on(signal, () => server.close(() => process.exit(0)));
}
