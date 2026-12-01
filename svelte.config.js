import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// adapter-node: the admin uploads posts onto the server filesystem,
		// so the site needs a persistent Node runtime.
		adapter: adapter()
	}
};

export default config;
