export type Locale = 'hu' | 'en';

export const LOCALES: Locale[] = ['hu', 'en'];
export const DEFAULT_LOCALE: Locale = 'hu';
export const LOCALE_COOKIE = 'locale';

export function isLocale(value: unknown): value is Locale {
	return value === 'hu' || value === 'en';
}

export function otherLocale(locale: Locale): Locale {
	return locale === 'hu' ? 'en' : 'hu';
}

const hu = {
	'site.tagline': 'Tanulás, tanítás, fejlődés',
	'site.description': 'Blog a tanulásról, tanításról és tudatos fejlődésről.',
	'nav.label': 'Főmenü',
	'skip.toContent': 'Ugrás a tartalomra',
	'nav.home': 'Főoldal',
	'nav.blog': 'Blog',
	'nav.about': 'Rólam',
	'nav.projects': 'Projektek',
	'nav.contact': 'Kapcsolat',

	'menu.open': 'Menü megnyitása',
	'menu.close': 'Menü bezárása',

	'hero.eyebrow': 'Fejlődjünk Tudatosan',
	'hero.title': 'Fejlesztőből tanár, és közben folyamatosan tanulok.',
	'hero.intro':
		'Pár éve még fiatal szoftverfejlesztőként dolgoztam, ma informatika tanár vagyok. Ez az oldal a tapasztalataimról szól: hogyan tanítom a programozást, mit tanultam a szakmában, és hogyan fejlődöm tudatosan.',
	'hero.cta.blog': 'Bejegyzések',
	'hero.cta.contact': 'Írj nekem',
	'hero.links.label': 'Gyorslinkek',

	'about.title': 'Rólam',
	'about.p1':
		'Informatika tanár vagyok, előtte évekig fejlesztőként dolgoztam. A kód és a tanítás ugyanazt kéri: világos gondolkodást, türelmet, és azt, hogy a másik ember szemszögéből is lásd a problémát.',
	'about.p2':
		'A blogban a saját utamat írom le: mit viszek magammal a fejlesztésből a tanterembe, mit tanultam a diákoktól, és hogyan lehet tudatosan fejlődni akkor is, ha nincs minden nap új projekt.',

	'skills.title': 'Amivel dolgozom',
	'skills.dev': 'Fejlesztés',
	'skills.teaching': 'Tanítás',
	'skills.craft': 'Szemlélet',

	'projects.title': 'Projektek',
	'projects.intro': 'Néhány dolog, amit az elmúlt időszakban építettem, fejlesztőként és tanárként.',
	'projects.visit': 'Megnézem',

	'latest.title': 'Legutóbbi bejegyzések',
	'latest.more': 'Összes bejegyzés',

	'blog.title': 'Blog',
	'blog.intro': 'Jegyzetek tanításról, fejlesztésről és arról, amit közben megtanultam.',
	'blog.empty':
		'Ezen a nyelven még nincs bejegyzés. Ha az admin felületen feltöltesz egyet, azonnal megjelenik itt.',
	'blog.emptyAll': 'Még egyetlen bejegyzés sincs feltöltve.',
	'blog.readMore': 'Elolvasom',
	'blog.readingTime': '{minutes} perc olvasás',
	'blog.back': 'Vissza a bloghoz',
	'blog.publishedOn': 'Közzétéve',
	'blog.updated': 'Frissítve',
	'blog.tags': 'Címkék',
	'blog.fallback': 'Ez a bejegyzés még nem érhető el magyarul, ezért angolul olvasod.',
	'blog.count': '{count} bejegyzés',

	'contact.title': 'Kapcsolat',
	'contact.intro':
		'A legjobb mód, ha e-mailt írsz. Nyitott vagyok szakmai beszélgetésre, tananyag-ötletekre és visszajelzésre.',

	'admin.offline.title': 'Az admin itt nem érhető el',
	'admin.offline.text':
		'Ez az oldal csak a publikus blogot szolgálja ki: a Vercelen nincs írható fájlrendszer, ezért a feltöltött bejegyzés nem tudna megmaradni. Az admin a számítógépen futó szerveren működik: ott indítsd el az npm run dev (fejlesztés) vagy az npm start (helyi build) parancsot, és nyisd meg a http://localhost:5173/admin/login vagy a http://localhost:3000/admin/login címet. A belépéshez a .env fájlban lévő ADMIN_USERNAME és ADMIN_PASSWORD kell.',

	'footer.note': 'Készült SvelteKittel, saját tartalomkezeléssel.',
	'footer.top': 'Vissza a tetejére',

	'lang.open': 'Nyelvválasztó megnyitása',
	'lang.close': 'Bezárás',
	'lang.title': 'Nyelv',
	'lang.hint': 'Válaszd ki, milyen nyelven olvasnád az oldalt.',
	'lang.active': 'Aktív',
	'lang.switchTo.hu': 'Váltás magyarra',
	'lang.switchTo.en': 'Váltás angolra'
} as const;

export type MessageKey = keyof typeof hu;

const en: Record<MessageKey, string> = {
	'site.tagline': 'Learning, teaching, growing',
	'site.description': 'A blog about learning, teaching and growing deliberately.',
	'nav.label': 'Main menu',
	'skip.toContent': 'Skip to content',
	'nav.home': 'Home',
	'nav.blog': 'Blog',
	'nav.about': 'About',
	'nav.projects': 'Projects',
	'nav.contact': 'Contact',

	'menu.open': 'Open menu',
	'menu.close': 'Close menu',

	'hero.eyebrow': 'Fejlődjünk Tudatosan',
	'hero.title': 'From developer to teacher, and still learning every day.',
	'hero.intro':
		'A few years ago I worked as a young software developer; today I teach computer science. This site is about what I have learned along the way: how I teach programming, what the craft gave me, and how I keep growing deliberately.',

	'hero.cta.blog': 'Read the blog',
	'hero.cta.contact': 'Say hello',
	'hero.links.label': 'Quick links',

	'about.title': 'About',
	'about.p1':
		'I teach computer science, and before that I worked as a developer for several years. Code and teaching ask for the same things: clear thinking, patience, and the ability to see a problem from someone else’s point of view.',
	'about.p2':
		'Here I write about my own path: what development gave me that I bring into the classroom, what my students taught me, and how to keep growing deliberately even when there is no new project every day.',

	'skills.title': 'What I work with',
	'skills.dev': 'Development',
	'skills.teaching': 'Teaching',
	'skills.craft': 'Approach',

	'projects.title': 'Projects',
	'projects.intro': 'A few things I have built recently, as a developer and as a teacher.',
	'projects.visit': 'Take a look',

	'latest.title': 'Latest posts',
	'latest.more': 'All posts',

	'blog.title': 'Blog',
	'blog.intro': 'Notes on teaching, development, and what I learn along the way.',
	'blog.empty':
		'No posts in this language yet. Upload one in the admin area and it shows up here immediately.',
	'blog.emptyAll': 'There are no posts yet.',
	'blog.readMore': 'Read post',
	'blog.readingTime': '{minutes} min read',
	'blog.back': 'Back to the blog',
	'blog.publishedOn': 'Published',
	'blog.updated': 'Updated',
	'blog.tags': 'Tags',
	'blog.fallback': 'This post is not available in English yet, so you are reading the Hungarian version.',
	'blog.count': '{count} posts',

	'contact.title': 'Contact',
	'contact.intro':
		'The best way to reach me is email. I am open to conversations about teaching, material ideas and feedback.',

	'admin.offline.title': 'The admin is not available here',
	'admin.offline.text':
		'This site only serves the public blog: Vercel has a read-only filesystem, so an uploaded post could not persist. The admin runs on the server on your computer: start npm run dev (development) or npm start (local build) there, and open http://localhost:5173/admin/login or http://localhost:3000/admin/login. Signing in needs ADMIN_USERNAME and ADMIN_PASSWORD from the .env file.',

	'footer.note': 'Built with SvelteKit and its own little content pipeline.',
	'footer.top': 'Back to top',

	'lang.open': 'Open the language picker',
	'lang.close': 'Close',
	'lang.title': 'Language',
	'lang.hint': 'Choose the language you would like to read the site in.',
	'lang.active': 'Active',
	'lang.switchTo.hu': 'Switch to Hungarian',
	'lang.switchTo.en': 'Switch to English'
};

const dictionaries: Record<Locale, Record<MessageKey, string>> = { hu, en };

/** Translate a key, replacing {placeholders} with the given params. */
export function t(
	locale: Locale,
	key: MessageKey,
	params?: Record<string, string | number>
): string {
	const dictionary = dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
	let value = dictionary[key] ?? dictionaries[DEFAULT_LOCALE][key] ?? key;

	if (params) {
		for (const [name, replacement] of Object.entries(params)) {
			value = value.replaceAll(`{${name}}`, String(replacement));
		}
	}

	return value;
}

export function formatDate(locale: Locale, isoDate: string): string {
	const date = new Date(`${isoDate}T12:00:00Z`);
	if (Number.isNaN(date.getTime())) return isoDate;

	return new Intl.DateTimeFormat(locale === 'hu' ? 'hu-HU' : 'en-GB', {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC'
	}).format(date);
}
