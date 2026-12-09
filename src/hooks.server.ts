import { redirect, type Handle } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from '$lib/i18n';
import { isLoggedIn } from '$lib/server/auth';
import { rateLimit } from '$lib/server/rateLimit';

// Vercel functions have a read-only filesystem, so uploads cannot persist there.
// The admin stays available on the local Node server; on Vercel the explanation
// page says so instead of bouncing the visitor back to the homepage.
const READ_ONLY_HOST = process.env.VERCEL === '1';
const ADMIN_UNAVAILABLE_PAGE = '/szerkesztes-helyben';

/** The CSP itself comes from SvelteKit (svelte.config.js). */
const SECURITY_HEADERS: Record<string, string> = {
	'x-content-type-options': 'nosniff',
	'x-frame-options': 'DENY',
	'referrer-policy': 'strict-origin-when-cross-origin',
	'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
	'cross-origin-opener-policy': 'same-origin'
};

function plain(text: string, status: number, headers: Record<string, string> = {}): Response {
	return new Response(text, {
		status,
		headers: { 'content-type': 'text/plain; charset=utf-8', ...headers }
	});
}

/**
 * SvelteKit compares the Origin header with the URL it built from the Host
 * header, so a forged Host would make a forged Origin look same-origin. Admin
 * writes are only accepted on the configured origin or on loopback.
 */
function isAllowedWriteHost(url: URL): boolean {
	const configured = env.ORIGIN?.trim();
	if (configured) {
		try {
			if (new URL(configured).host === url.host) return true;
		} catch {
			/* a malformed ORIGIN is ignored; loopback still works */
		}
	}

	const host = url.hostname.replace(/^\[|\]$/g, '');
	return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export const handle: Handle = async ({ event, resolve }) => {
	if (READ_ONLY_HOST && event.url.pathname.startsWith('/admin')) {
		redirect(303, ADMIN_UNAVAILABLE_PAGE);
	}

	// The one public form a script can flood; the admin actions need a session.
	if (event.request.method === 'POST' && event.url.pathname === '/locale') {
		const limit = rateLimit(`locale:${event.getClientAddress()}`, 20, 5 * 60_000);
		if (!limit.allowed) {
			return plain('Too Many Requests', 429, { 'retry-after': String(limit.retryAfter) });
		}
	}

	// Layout loads do not run for form actions, so admin writes are gated here
	// too. It is a safety net for any action that forgets its own check.
	const isAdminWrite =
		event.request.method === 'POST' &&
		event.url.pathname.startsWith('/admin') &&
		event.url.pathname !== '/admin/login';

	if (isAdminWrite) {
		if (!isAllowedWriteHost(event.url)) {
			return plain('Forbidden', 403);
		}

		// A plain text/plain body is a CORS "simple request", which a malicious
		// page can send without a preflight; the actions only ever read forms.
		const type = (event.request.headers.get('content-type') ?? '').toLowerCase();
		const isFormBody =
			type.startsWith('application/x-www-form-urlencoded') ||
			type.startsWith('multipart/form-data');

		if (!isFormBody) {
			return plain('Unsupported Media Type', 415);
		}

		if (!isLoggedIn(event.cookies)) {
			redirect(303, '/admin/login');
		}
	}

	const stored = event.cookies.get(LOCALE_COOKIE);
	event.locals.locale = isLocale(stored) ? stored : DEFAULT_LOCALE;

	const response = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', event.locals.locale)
	});

	// The explanation page replaces the admin on Vercel. The meta tag already
	// covers it; the header also keeps it out of index for non-HTML responses.
	if (event.url.pathname === ADMIN_UNAVAILABLE_PAGE) {
		response.headers.set('x-robots-tag', 'noindex');
	}

	// The admin pages contain the post list and the session-bound forms; a
	// shared cache must never keep them.
	if (event.url.pathname.startsWith('/admin')) {
		response.headers.set('cache-control', 'no-store');
	}

	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		if (!response.headers.has(name)) response.headers.set(name, value);
	}

	return response;
};
