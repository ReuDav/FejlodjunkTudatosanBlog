// Checks the live deployment: status codes, <html lang>, canonical, hreflang,
// sitemap alternates, both RSS feeds and the game download. Run after deploy:
//   npm run check:live -- https://your-domain
// Exits with 1 when any check fails, so it can gate a release.
import { statSync } from 'node:fs';

const base = (process.argv[2] ?? process.env.LIVE_URL ?? '').replace(/\/+$/, '');
if (!base) {
	console.error('Usage: node scripts/check-live.mjs https://your-domain');
	process.exit(2);
}

const origin = new URL(base).origin;
let failed = 0;

function check(name, ok, detail = '') {
	if (!ok) failed++;
	console.log(`${ok ? 'OK  ' : 'FAIL'}  ${name}${!ok && detail ? ` — ${detail}` : ''}`);
}

function attrsOf(tag) {
	const attrs = {};
	for (const [, key, value] of tag.matchAll(/([a-z-]+)="([^"]*)"/g)) attrs[key] = value;
	return attrs;
}

function linkTags(html) {
	return [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attrsOf(tag));
}

async function get(path, init) {
	const res = await fetch(origin + path, init);
	return { res, text: await res.text() };
}

const seenAlternates = new Set();

async function checkPage(path, expectedLang) {
	const { res, text } = await get(path);
	const url = origin + path;
	check(`${path} → 200`, res.status === 200, `status ${res.status}`);
	check(
		`${path} <html lang="${expectedLang}">`,
		new RegExp(`<html[^>]*lang="${expectedLang}"`).test(text)
	);
	if (res.status !== 200) return;

	const links = linkTags(text);
	const canonical = links.find((link) => link.rel === 'canonical')?.href;
	check(`${path} canonical = saját URL`, canonical === url, `kapott: ${canonical}`);

	const alternates = new Map(
		links
			.filter((link) => link.rel === 'alternate' && link.hreflang && link.hreflang !== 'x-default')
			.map((link) => [link.hreflang, link.href])
	);
	const xDefault = links.find((link) => link.rel === 'alternate' && link.hreflang === 'x-default')?.href;

	check(
		`${path} hreflang="${expectedLang}" önmagára mutat`,
		alternates.get(expectedLang) === url,
		`kapott: ${alternates.get(expectedLang)}`
	);
	check(
		`${path} x-default abszolút URL a domainen`,
		Boolean(xDefault) && (xDefault === origin || xDefault.startsWith(`${origin}/`)),
		String(xDefault)
	);

	for (const [lang, href] of alternates) {
		check(
			`${path} hreflang="${lang}" abszolút URL a domainen`,
			href === origin || href.startsWith(`${origin}/`),
			href
		);
		seenAlternates.add(href);
	}
	if (xDefault) seenAlternates.add(xDefault);
}

async function checkSitemap() {
	const { res, text } = await get('/sitemap.xml');
	check('/sitemap.xml → 200', res.status === 200, `status ${res.status}`);
	if (res.status !== 200) return;

	check(
		'/sitemap.xml xhtml névtér',
		text.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
	);

	const blocks = [...text.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
	check('/sitemap.xml nem üres', blocks.length > 0, `${blocks.length} <url>`);

	const locs = [];
	let missingXDefault = 0;
	let missingSelf = 0;
	let foreign = 0;

	for (const block of blocks) {
		const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1] ?? '';
		locs.push(loc);
		if (loc !== origin && !loc.startsWith(`${origin}/`)) foreign++;

		const links = [...block.matchAll(/<xhtml:link\b[^>]*>/g)].map(([tag]) => attrsOf(tag));
		const hreflangs = links.map((link) => link.hreflang);
		if (!hreflangs.includes('x-default')) missingXDefault++;
		const self = links.find((link) => link.hreflang !== 'x-default' && link.href === loc);
		if (!self) missingSelf++;
		for (const link of links) {
			if (!link.href || (link.href !== origin && !link.href.startsWith(`${origin}/`))) foreign++;
		}
	}

	check('minden <loc> az éles domainre mutat', foreign === 0, `${foreign} rossz URL`);
	check('nincs ismétlődő <loc>', new Set(locs).size === locs.length);
	check('minden <url> tartalmaz x-default alternatívát', missingXDefault === 0, `${missingXDefault} hiányzik`);
	check(
		'minden <url> alternatívái között ott van saját maga',
		missingSelf === 0,
		`${missingSelf} hiányzik`
	);

	// Every listed URL must answer, and its own canonical must point to itself.
	const badLocs = [];
	for (const loc of locs) {
		const res = await fetch(loc);
		if (res.status !== 200) {
			badLocs.push(`${loc} (${res.status})`);
			continue;
		}
		const html = await res.text();
		const canonical = linkTags(html).find((link) => link.rel === 'canonical')?.href;
		if (canonical !== loc) badLocs.push(`${loc} (canonical: ${canonical})`);
	}
	check('minden sitemap URL 200 és önmagára canonical', badLocs.length === 0, badLocs.slice(0, 3).join(', '));
}

async function checkRss() {
	const feeds = [
		{ path: '/rss.xml', lang: 'hu', home: `${origin}/`, itemPrefix: `${origin}/blog/` },
		{ path: '/en/rss.xml', lang: 'en', home: `${origin}/en`, itemPrefix: `${origin}/en/blog/` }
	];

	for (const feed of feeds) {
		const { res, text } = await get(feed.path);
		check(`${feed.path} → 200`, res.status === 200, `status ${res.status}`);
		if (res.status !== 200) continue;

		check(`${feed.path} <language>${feed.lang}</language>`, text.includes(`<language>${feed.lang}</language>`));

		const channelLink = text.match(/<link>([^<]+)<\/link>/)?.[1];
		check(`${feed.path} csatorna link = ${feed.home}`, channelLink === feed.home, `kapott: ${channelLink}`);

		check(
			`${feed.path} atom self = saját URL`,
			text.includes(`<atom:link href="${origin}${feed.path}"`),
			'hiányzik vagy rossz az atom:link'
		);

		const items = [...text.matchAll(/<item>[\s\S]*?<\/item>/g)].map((match) => match[0]);
		const links = items.map((item) => item.match(/<link>([^<]+)<\/link>/)?.[1] ?? '');
		const wrong = links.filter((link) => !link.startsWith(feed.itemPrefix));
		check(
			`${feed.path} ${items.length} item, mind nyelvhelyes link`,
			items.length > 0 && wrong.length === 0,
			wrong.slice(0, 3).join(', ') || 'nincs item'
		);

		const guids = items.map((item) => item.match(/<guid[^>]*>([^<]+)<\/guid>/)?.[1] ?? '');
		check(`${feed.path} guid = link`, guids.every((guid, index) => guid === links[index]));
	}

	for (const [query, target] of [
		['/rss.xml?lang=en', '/en/rss.xml'],
		['/en/rss.xml?lang=hu', '/rss.xml']
	]) {
		const res = await fetch(origin + query, { redirect: 'manual' });
		const location = res.headers.get('location');
		check(
			`${query} → 301 ${target}`,
			res.status === 301 && location === `${origin}${target}`,
			`status ${res.status}, location ${location}`
		);
	}
}

async function checkDownloads() {
	const files = [
		'/downloads/ShatteredBaldursDungeon.exe',
		'/downloads/ShatteredBaldursDungeon-linux.tar.gz'
	];

	for (const pagePath of ['/projektek', '/en/projektek']) {
		const { res, text } = await get(pagePath);
		check(`${pagePath} → 200`, res.status === 200, `status ${res.status}`);
		if (res.status !== 200) continue;

		const anchors = [...text.matchAll(/<a\b[^>]*>/g)].map(([tag]) => attrsOf(tag));
		for (const path of files) {
			const button = anchors.find((anchor) => anchor.href === path);
			check(
				`${pagePath} letöltés gomb: ${path}`,
				Boolean(button) && 'download' in button && text.includes('Shattered Baldurs Dungeon'),
				button ? 'a download attribútum hiányzik' : 'nincs ilyen link'
			);
		}
	}

	for (const path of files) {
		let localSize = 0;
		try {
			localSize = statSync(new URL(`../static${path}`, import.meta.url)).size;
		} catch {
			// No local copy: fall back to any non-empty file.
		}

		const res = await fetch(origin + path, { method: 'HEAD' });
		const length = Number(res.headers.get('content-length') ?? 0);
		const type = res.headers.get('content-type') ?? '';
		check(`${path} → 200`, res.status === 200, `status ${res.status}`);
		check(
			`${path} teljes fájl, nem HTML`,
			!type.includes('text/html') && (localSize > 0 ? length === localSize : length > 0),
			`content-length: ${length}, type: ${type}`
		);
	}
}

console.log(`Éles ellenőrzés: ${origin}\n`);

await checkPage('/', 'hu');
await checkPage('/en', 'en');
await checkPage('/blog', 'hu');
await checkPage('/en/blog', 'en');
await checkPage('/rolam', 'hu');
await checkPage('/en/rolam', 'en');
await checkPage('/projektek', 'hu');
await checkPage('/en/projektek', 'en');
await checkDownloads();

for (const href of [...seenAlternates].sort()) {
	const path = href.slice(origin.length) || '/';
	const res = await fetch(href);
	check(`hreflang cél ${path} → 200`, res.status === 200, `status ${res.status}`);
}

await checkSitemap();
await checkRss();

console.log(`\n${failed === 0 ? 'Minden ellenőrzés rendben.' : `${failed} ellenőrzés hibás.`}`);
process.exit(failed === 0 ? 0 : 1);
