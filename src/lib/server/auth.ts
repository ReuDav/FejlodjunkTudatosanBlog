import { env } from '$env/dynamic/private';
import { redirect } from '@sveltejs/kit';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';

const SESSION_COOKIE = 'admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const USERNAME = env.ADMIN_USERNAME ?? 'admin';
const PASSWORD = env.ADMIN_PASSWORD ?? '';
const SECRET = env.AUTH_SECRET ?? '';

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

export function startSession(cookies: Cookies): void {
	const expires = Date.now() + SESSION_TTL_MS;
	const payload = `${expires}`;
	cookies.set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: env.NODE_ENV === 'production',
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
