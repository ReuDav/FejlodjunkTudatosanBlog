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
		adapter,
		// Inline scripts are hashed by the kit itself, so script-src stays
		// without 'unsafe-inline'. Inline style *attributes* are used by the
		// markup; they cannot run code, hence style-src keeps 'unsafe-inline'.
		// 'blob:' is needed by the 3D model viewer: the GLB embeds its
		// textures, and three.js decodes them through blob: URLs that only
		// our own page code creates.
		csp: {
			mode: 'auto',
			directives: {
				'default-src': ['self'],
				'script-src': ['self'],
				'style-src': ['self', 'unsafe-inline'],
				'img-src': ['self', 'blob:'],
				'connect-src': ['self', 'blob:', 'ws:', 'wss:'],
				'object-src': ['none'],
				'base-uri': ['self'],
				'form-action': ['self'],
				'frame-ancestors': ['none']
			}
		}
	}
};

export default config;
