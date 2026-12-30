import type { Locale } from '$lib/i18n';

export type Project = {
	name: string;
	href: string;
	tags: string[];
	description: Record<Locale, string>;
	/** Files to download, one button each. The first one is the same as `href`. */
	downloads?: { href: string; label: string }[];
};

/** Replace these with your own projects. */
export const projects: Project[] = [
	{
		name: 'Shattered Baldurs Dungeon',
		href: '/downloads/ShatteredBaldursDungeon.exe',
		tags: ['Game', 'Windows', 'Linux'],
		downloads: [
			{ href: '/downloads/ShatteredBaldursDungeon.exe', label: 'Windows (.exe)' },
			{ href: '/downloads/ShatteredBaldursDungeon-linux.tar.gz', label: 'Linux (.tar.gz)' }
		],
		description: {
			hu: 'Saját készítésű játék Windowsra és Linuxra. Egyetlen program: indításkor menüből választhatsz a játék és az eszközök (edzőterem, szintnéző, tárgynéző, modellszerkesztő) között. Windowson töltsd le az .exe fájlt és indítsd el. Linuxon (Mint 20+, Ubuntu 20.04+) csomagold ki a letöltött fájlt, és indítsd el benne a játékot.',
			en: 'A game for Windows and Linux, made by me. One program: a start menu lets you pick the game or a tool (training hall, floor viewer, item viewer, model editor). On Windows, download the .exe file and run it. On Linux (Mint 20+, Ubuntu 20.04+), extract the archive and start the game inside.'
		}
	},
	{
		name: 'Tudatos Blog',
		href: '/blog',
		tags: ['SvelteKit', 'Markdown', 'i18n'],
		description: {
			hu: 'Ez az oldal: saját markdown alapú blog, admin feltöltéssel és kétnyelvű tartalommal, adatbázis nélkül.',
			en: 'This very site: a markdown blog with admin uploads and bilingual content, without a database.'
		}
	},
	{
		name: 'Animal Trust',
		href: 'https://www.animaltrust.org.uk/',
		tags: ['Next.js', 'TypeScript', 'REST API', 'Strapi CMS'],
		description: {
			hu: 'Modern állatorvosi webes platform: Next.js és TypeScript frontend, statikus oldalgenerálás, Strapi CMS és REST API integráció.',
			en: 'A modern veterinary web platform: Next.js and TypeScript frontend, static site generation, Strapi CMS and REST API integration.'
		}
	},
	{
		name: 'Hellowine',
		href: 'https://hellowine.com/',
		tags: ['Angular', 'Laravel', 'MySQL', 'REST API'],
		description: {
			hu: 'Borkóstolókat és borélményeket bemutató platform: Angular frontend Laravel backenddel, MySQL adatbázissal, REST API-n keresztül.',
			en: 'A platform presenting wine tastings and wine experiences: an Angular frontend with a Laravel backend and MySQL database, wired together through a REST API.'
		}
	},
	{
		name: 'TOPiN',
		href: 'https://topin.hu/',
		tags: ['Vue 3', 'Frontend', 'Redesign'],
		description: {
			hu: 'A cég weboldalának újratervezése Vue 3-mal, a meglévő tartalom és arculat megtartásával.',
			en: 'A redesign of the company website with Vue 3, keeping the existing content and brand.'
		}
	}
];
