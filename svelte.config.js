import node from '@sveltejs/adapter-node';
import vercel from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// Vercel builds with its own adapter. Everywhere else the Node server is kept,
// because the admin writes posts and images into the content directory.
const adapter = process.env.VERCEL ? vercel() : node();

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter
	}
};

export default config;
