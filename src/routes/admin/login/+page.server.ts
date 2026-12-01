import { fail, redirect } from '@sveltejs/kit';
import { isAuthConfigured, safeRedirect, startSession, verifyCredentials } from '$lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

type LoginResult = { error: string | null; username: string };

export const load: PageServerLoad = async ({ url }) => {
	return { next: safeRedirect(url.searchParams.get('next'), '/admin') };
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const data = await request.formData();
		const username = data.get('username')?.toString() ?? '';
		const password = data.get('password')?.toString() ?? '';

		if (!isAuthConfigured()) {
			return fail(500, {
				error:
					'Hiányzó beállítás: állítsd be az ADMIN_PASSWORD és AUTH_SECRET értékeket a .env fájlban.',
				username
			} satisfies LoginResult);
		}

		if (!username || !password) {
			return fail(400, {
				error: 'Add meg a felhasználónevet és a jelszót.',
				username
			} satisfies LoginResult);
		}

		if (!verifyCredentials(username, password)) {
			// Small delay to slow down guessing.
			await new Promise((resolve) => setTimeout(resolve, 500));
			return fail(401, {
				error: 'Hibás felhasználónév vagy jelszó.',
				username
			} satisfies LoginResult);
		}

		startSession(cookies);
		redirect(
			303,
			safeRedirect(data.get('next')?.toString() ?? url.searchParams.get('next'), '/admin')
		);
	}
};
