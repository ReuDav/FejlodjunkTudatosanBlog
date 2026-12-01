import type { Locale } from '$lib/i18n';

export type Project = {
	name: string;
	href: string;
	tags: string[];
	description: Record<Locale, string>;
};

/** Replace these with your own projects. */
export const projects: Project[] = [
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
		name: 'Órai feladatbank',
		href: '#',
		tags: ['Tananyag', 'Python', 'Algoritmusok'],
		description: {
			hu: 'Fokozatosan nehezedő feladatsor kezdő programozó diákoknak, megoldásokkal és tanári jegyzetekkel.',
			en: 'A gradually harder exercise set for beginner programming students, with solutions and teacher notes.'
		}
	},
	{
		name: 'Interaktív óravázlatok',
		href: '#',
		tags: ['HTML', 'Oktatás', 'Design'],
		description: {
			hu: 'Böngészőben futó, kipróbálható szemléltető anyagok algoritmusokhoz és hálózati alapokhoz.',
			en: 'Browser-based, hands-on materials for demonstrating algorithms and networking basics.'
		}
	}
];
