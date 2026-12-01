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

await import('./build/index.js');
