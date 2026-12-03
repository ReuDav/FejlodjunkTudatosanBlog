import { env } from '$env/dynamic/private';
import { redirect } from '@sveltejs/kit';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';

const SESSION_COOKIE = 'admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const USERNAME = env.ADMIN_USERNAME ?? 'admin';
const PASSWORD = env.ADMIN_PASSWORD ?? '';
const SECRET = env.AUTH_SECRET ?? '';

const MIN_PASSWORD_LENGTH = 12;
const MIN_SECRET_LENGTH = 16;
const COMMON_PASSWORDS = new Set([
	'admin',
	'password',
	'password123',
	'jelszo',
	'jelszó',
	'123456',
	'changeme',
	'valtoztasd-meg'
]);

/** Login is only possible when credentials and a signing secret are configured. */
export function isAuthConfigured(): boolean {
	return PASSWORD.length > 0 && SECRET.length > 0;
}

function sign(payload: string): string {
	return createHmac('sha256', SECRET).update(payload).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
	const left = createHmac('sha256', SECRET || 'no-secret').update(a).digest();
	const right = createHmac('sha256', SECRET || 'no-secret').update(b).digest();
	return timingSafeEqual(left, right);
}

export function verifyCredentials(username: string, password: string): boolean {
	if (!isAuthConfigured()) return false;
	// Evaluate both comparisons so timing does not reveal which one failed.
	const userOk = safeEqual(username.trim(), USERNAME);
	const passwordOk = safeEqual(password, PASSWORD);
	return userOk && passwordOk;
}

/**
 * Form actions are not covered by the admin layout load, so every write has to
 * check the session itself. Redirecting keeps the plain HTML form working.
 */
export function requireSession(cookies: Cookies): void {
	if (!isLoggedIn(cookies)) {
		redirect(303, '/admin/login');
	}
}

/**
 * Weak credentials are reported to the owner instead of blocking the login:
 * a hard failure here would lock somebody out of their own admin.
 */
export function credentialWarnings(): string[] {
	const warnings: string[] = [];
	if (!isAuthConfigured()) return warnings;

	if (PASSWORD.length < MIN_PASSWORD_LENGTH) {
		warnings.push(`Az ADMIN_PASSWORD rövid: legalább ${MIN_PASSWORD_LENGTH} karakter ajánlott.`);
	}
	if (COMMON_PASSWORDS.has(PASSWORD.toLowerCase())) {
		warnings.push('Az ADMIN_PASSWORD egy könnyen kitalálható szó, cseréld le.');
	}
	if (SECRET.length < MIN_SECRET_LENGTH) {
		warnings.push(`Az AUTH_SECRET rövid: legalább ${MIN_SECRET_LENGTH} karakter ajánlott.`);
	}

	return warnings;
}

/**
 * The cookie is Secure whenever the page itself was served over HTTPS. Tying it
 * to NODE_ENV would either drop the flag in production builds or make the
 * local plain-HTTP admin unable to log in.
 */
export function startSession(cookies: Cookies, secure: boolean): void {
	const expires = Date.now() + SESSION_TTL_MS;
	const payload = `${expires}`;
	cookies.set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure,
		maxAge: Math.floor(SESSION_TTL_MS / 1000)
	});
}

export function isLoggedIn(cookies: Cookies): boolean {
	if (!SECRET) return false;
	const raw = cookies.get(SESSION_COOKIE);
	if (!raw) return false;

	const [payload, signature] = raw.split('.');
	if (!payload || !signature) return false;

	const expires = Number(payload);
	if (!Number.isFinite(expires) || expires < Date.now()) return false;

	return safeEqual(signature, sign(payload));
}

export function endSession(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeRedirect(target: string | null | undefined, fallback = '/admin'): string {
	if (!target) return fallback;
	if (!target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) return fallback;
	// Control characters would end up in the Location header (and break the response).
	if (/[\u0000-\u001f\u007f]/.test(target)) return fallback;
	return target;
}
