import type { Locale } from '$lib/i18n';
import { tr } from '$lib/i18n/ui';

export type SkillGroup = {
	title: () => string;
	items: Record<Locale, string[]>;
};

/** Edit this file to fit your own background. */
export const skillGroups: SkillGroup[] = [
	{
		title: () => tr('skills.dev'),
		items: {
			hu: ['Svelte & SvelteKit', 'TypeScript', 'Modern CSS', 'Akadálymentes felületek', 'Markdown alapú tartalom'],
			en: ['Svelte & SvelteKit', 'TypeScript', 'Modern CSS', 'Accessible interfaces', 'Markdown-based content']
		}
	},
	{
		title: () => tr('skills.teaching'),
		items: {
			hu: ['Informatika órák', 'Projektalapú tanulás', 'Tananyagírás', 'Differenciált feladatok', 'Visszajelzés-adás'],
			en: ['Computer science lessons', 'Project-based learning', 'Writing materials', 'Differentiated tasks', 'Giving feedback']
		}
	},
	{
		title: () => tr('skills.craft'),
		items: {
			hu: ['Tudatos tanulás', 'Rendszeres írás', 'Reflexió', 'Türelmes magyarázat'],
			en: ['Deliberate learning', 'Regular writing', 'Reflection', 'Patient explanation']
		}
	}
];
