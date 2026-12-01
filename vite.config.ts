import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		// Posts are written at runtime; don't let the watcher react to them.
		watch: { ignored: ['**/content/**'] }
	}
});
