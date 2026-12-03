/**
 * Local production server (`npm start`).
 *
 * The Node adapter listens on 0.0.0.0 and caps request bodies at 512 kB by
 * default. The first would publish the admin to the local network, the second
 * rejects the 8 MB images the upload form allows. Both are set here unless the
 * environment already provides them.
 */
process.env.HOST ??= '127.0.0.1';
process.env.BODY_SIZE_LIMIT ??= '10M';

/**
 * `npm run dev` loads .env, a production server does not; without it the admin
 * would claim no password is configured. Values already in the environment win,
 * so `ADMIN_PASSWORD=... npm start` still overrides the file.
 */
try {
	process.loadEnvFile?.('.env');
} catch {
	// No .env is fine: the blog runs, only the admin login needs it.
}

/**
 * The Node adapter assumes it runs behind an HTTPS proxy and builds URLs with
 * https, while this server answers plain HTTP. SvelteKit compares the Origin
 * header with that URL, so every form post (the language switcher, the admin
 * login) would be rejected as cross-site. When the app is published behind
 * HTTPS, set ORIGIN to the public URL instead.
 */
process.env.ORIGIN ??= `http://127.0.0.1:${process.env.PORT ?? 3000}`;

await import('./build/index.js');
