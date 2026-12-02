import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT ?? 3000);
const DATA_DIR = process.env.DATA_DIR ?? '/data';
const POSTS_DIR = path.join(DATA_DIR, 'posts');
const API_TOKEN = process.env.API_TOKEN ?? '';
const MAX_POSTS = 500;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
const LANGS = new Set(['hu', 'en']);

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

// --- tárolás: egy JSON fájl /data/posts/<slug>.json, atomikus írással
function postFile(slug) {
  return path.join(POSTS_DIR, `${slug}.json`);
}

async function readPost(slug) {
  try {
    return JSON.parse(await fs.readFile(postFile(slug), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function writePost(post) {
  const target = postFile(post.slug);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  const payload = JSON.stringify(post, null, 2);
  await fs.writeFile(tmp, payload, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tmp, target);
}

async function listPosts() {
  const names = await fs.readdir(POSTS_DIR).catch(() => []);
  const posts = [];
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    const post = await readPost(name.slice(0, -'.json'.length)).catch(() => null);
    if (post) {
      posts.push({
        slug: post.slug,
        title: post.title,
        lang: post.lang,
        date: post.date,
        updatedAt: post.updatedAt,
      });
    }
  }
  return posts.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

function validate(input) {
  if (!input || typeof input !== 'object') return 'JSON törzs kell';
  const { title, lang, date, body } = input;
  if (typeof title !== 'string' || title.trim().length < 3 || title.length > 200) {
    return 'title: 3–200 karakter';
  }
  if (typeof lang !== 'string' || !LANGS.has(lang)) return 'lang: hu vagy en';
  if (date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'date: YYYY-MM-DD';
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
    if (!SLUG_RE.test(req.params.slug)) return res.status(400).json({ error: 'érvénytelen slug' });
    const post = await readPost(req.params.slug);
    if (!post) return res.status(404).json({ error: 'nincs ilyen bejegyzés' });
    res.json(post);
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

    const existing = await readPost(slug);
    if (!existing && (await listPosts()).length >= MAX_POSTS) {
      return res.status(409).json({ error: `legfeljebb ${MAX_POSTS} bejegyzés` });
    }

    const now = new Date().toISOString();
    const post = {
      slug,
      title: req.body.title.trim(),
      lang: req.body.lang,
      date: req.body.date ?? now.slice(0, 10),
      body: req.body.body,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await writePost(post);
    res.status(existing ? 200 : 201).json(post);
  } catch (err) {
    next(err);
  }
});

app.delete('/posts/:slug', requireToken, async (req, res, next) => {
  try {
    if (!SLUG_RE.test(req.params.slug)) return res.status(400).json({ error: 'érvénytelen slug' });
    await fs.unlink(postFile(req.params.slug)).catch((err) => {
      if (err.code !== 'ENOENT') throw err;
    });
    res.status(204).end();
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
