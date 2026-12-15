import fs from 'node:fs';
import path from 'node:path';

/**
 * Local Vercel build for Windows.
 *
 * @sveltejs/adapter-vercel links every route to the shared function with
 * directory symlinks. Windows lets a normal user create symlinks only in
 * Developer Mode or with administrator rights; without them Node throws
 * EPERM. A directory junction needs no extra rights, so when the symlink call
 * fails that way, the same link is created as a junction. Vercel builds run on
 * Linux and never execute this fallback.
 */
if (process.platform === 'win32') {
	const symlinkSync = fs.symlinkSync;
	fs.symlinkSync = function symlinkWithJunctionFallback(target, linkPath, type) {
		try {
			return symlinkSync.call(this, target, linkPath, type);
		} catch (error) {
			if (error.code !== 'EPERM' && error.code !== 'EACCES') throw error;

			const linkAbsolute = path.resolve(linkPath);
			const targetAbsolute = path.resolve(path.dirname(linkAbsolute), target);
			const stats = fs.statSync(targetAbsolute, { throwIfNoEntry: false });
			if (!stats?.isDirectory()) throw error;

			fs.rmSync(linkAbsolute, { recursive: true, force: true });
			return symlinkSync.call(this, targetAbsolute, linkAbsolute, 'junction');
		}
	};
}

process.env.VERCEL ??= '1';

const { build } = await import('vite');
await build();
