import { fail, redirect } from '@sveltejs/kit';
import { isAuthConfigured, safeRedirect, startSession, verifyCredentials } from '$lib/server/auth';
import { clearRateLimit, rateLimit } from '$lib/server/rateLimit';
import type { Actions, PageServerLoad } from './$types';

type LoginResult = { error: string | null; username: string };

// 10 failed attempts in 15 minutes, then refused until the window ends.
const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 15 * 60_000;

export const load: PageServerLoad = async ({ url }) => {
	return { next: safeRedirect(url.searchParams.get('next'), '/admin') };
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress, setHeaders }) => {
		const data = await request.formData();
		const username = (data.get('username')?.toString() ?? '').slice(0, 200);
		const password = data.get('password')?.toString() ?? '';

		if (!isAuthConfigured()) {
			return fail(500, {
				error:
					'Hiányzó beállítás: állítsd be az ADMIN_PASSWORD és AUTH_SECRET értékeket a .env fájlban.',
				username
			} satisfies LoginResult);
		}

		// A password this long is not a typo but an attempt to make the HMAC work.
		if (password.length > 1024) {
			return fail(400, { error: 'Hibás felhasználónév vagy jelszó.', username } satisfies LoginResult);
		}

		if (!username || !password) {
			return fail(400, {
				error: 'Add meg a felhasználónevet és a jelszót.',
				username
			} satisfies LoginResult);
		}

		const client = `login:${getClientAddress()}`;

		if (!verifyCredentials(username, password)) {
			const limit = rateLimit(client, LOGIN_LIMIT, LOGIN_WINDOW_MS);

			if (!limit.allowed) {
				setHeaders({ 'retry-after': String(limit.retryAfter) });
				return fail(429, {
					error: 'Túl sok sikertelen belépés. Próbáld újra később.',
					username
				} satisfies LoginResult);
			}

			// The delay slows a single client down; the limiter stops a parallel one.
			await new Promise((resolve) => setTimeout(resolve, 500));
			return fail(401, {
				error: 'Hibás felhasználónév vagy jelszó.',
				username
			} satisfies LoginResult);
		}

		clearRateLimit(client);
		// The cookie is Secure exactly when the login page itself was HTTPS.
		startSession(cookies, url.protocol === 'https:');
		redirect(
			303,
			safeRedirect(data.get('next')?.toString() ?? url.searchParams.get('next'), '/admin')
		);
	}
};
