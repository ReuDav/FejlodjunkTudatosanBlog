// Builds one Open Graph card per post into static/og/, in the site palette.
// Run `npm run og` after a post is added or its title changes; the cards are
// committed, because the server has no image pipeline and the browser fonts
// differ per machine.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const POSTS_DIR = 'content/posts';
const OUT_DIR = 'static/og';

const PAPER = '#f7f4ed';
const INK = '#1d1a16';
const MUTED = '#6b6358';
const LINE = '#ddd5c7';
const ACCENT = '#b0532c';
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";
const SANS = "'Segoe UI', Arial, sans-serif";

const WIDTH = 1200;
const HEIGHT = 630;
const MARGIN = 96;
const MAX_TEXT_WIDTH = WIDTH - MARGIN * 2 - 40;
const MAX_LINES = 3;

const LANGUAGE_LABEL = { hu: 'BLOG · MAGYAR', en: 'BLOG · ENGLISH' };

function escapeXml(value) {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

/** Rough text width, because the SVG renderer gives no metrics back. */
function textWidth(text, fontSize, factor) {
	return text.length * fontSize * factor;
}

function wrap(text, fontSize) {
	const lines = [];
	let line = '';

	for (const word of text.split(/\s+/).filter(Boolean)) {
		const next = line ? `${line} ${word}` : word;
		if (line && textWidth(next, fontSize, 0.5) > MAX_TEXT_WIDTH) {
			lines.push(line);
			line = word;
		} else {
			line = next;
		}
	}

	if (line) lines.push(line);

	return lines;
}

/** The largest size that keeps the title inside MAX_LINES. */
function fitTitle(title) {
	for (let size = 76; size >= 44; size -= 4) {
		if (wrap(title, size).length <= MAX_LINES) return { size, lines: wrap(title, size) };
	}

	return { size: 44, lines: wrap(title, 44).slice(0, MAX_LINES) };
}

function card(title, lang) {
	const { size, lines } = fitTitle(title);
	const lineHeight = Math.round(size * 1.16);
	const lastBaseline = 462;
	const firstBaseline = lastBaseline - (lines.length - 1) * lineHeight;

	const titleLines = lines
		.map(
			(line, index) =>
				`<text x="${MARGIN}" y="${firstBaseline + index * lineHeight}" class="title">${escapeXml(line)}</text>`
		)
		.join('\n\t');

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
	<style>
		.title { font-family: ${SERIF}; font-size: ${size}px; fill: ${INK}; }
		.label { font-family: ${SANS}; font-size: 19px; letter-spacing: 3.4px; fill: ${MUTED}; }
		.foot { font-family: ${SANS}; font-size: 17px; letter-spacing: 2.6px; fill: ${MUTED}; }
	</style>
	<rect width="${WIDTH}" height="${HEIGHT}" fill="${PAPER}" />
	<g fill="none" stroke="${LINE}" stroke-width="2">
		<path d="M 1010 128 L 1178 342 L 1010 556" />
		<path d="M 1062 196 L 1168 342 L 1062 488" />
	</g>
	<g transform="translate(${MARGIN + 12} 96) rotate(45)">
		<rect x="-11" y="-11" width="22" height="22" fill="${ACCENT}" />
	</g>
	<text x="${MARGIN + 44}" y="105" class="label">FEJLŐDJÜNK TUDATOSAN</text>
	${titleLines}
	<rect x="${MARGIN}" y="516" width="64" height="3" fill="${ACCENT}" />
	<text x="${MARGIN + 84}" y="526" class="foot">${LANGUAGE_LABEL[lang]}</text>
</svg>`;
}

function frontmatterTitle(raw) {
	const match = raw.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
	if (!match) return undefined;

	const titleLine = match[1].split(/\r?\n/).find((line) => /^title\s*:/i.test(line));
	if (!titleLine) return undefined;

	return titleLine
		.replace(/^title\s*:\s*/i, '')
		.trim()
		.replace(/^["']|["']$/g, '');
}

const files = (await fs.readdir(POSTS_DIR)).filter((file) => /\.(md|markdown|txt)$/i.test(file));
await fs.mkdir(OUT_DIR, { recursive: true });

for (const file of files) {
	const lang = file.match(/\.(hu|en)\.(md|markdown|txt)$/i)?.[1].toLowerCase();
	const slug = file.replace(/\.(hu|en)\.(md|markdown|txt)$/i, '');
	if (!lang || !slug) continue;

	const raw = await fs.readFile(path.join(POSTS_DIR, file), 'utf8');
	const title = frontmatterTitle(raw);
	if (!title) {
		console.warn(`no title, skipped: ${file}`);
		continue;
	}

	const out = path.join(OUT_DIR, `${slug}.${lang}.jpg`);
	await sharp(Buffer.from(card(title, lang)))
		.jpeg({ quality: 86, chromaSubsampling: '4:4:4' })
		.toFile(out);

	const { size } = await fs.stat(out);
	console.log(`${out}  ${size} B  "${title}"`);
}
