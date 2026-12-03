/**
 * Fixed window counters for the endpoints a script can flood: the login form
 * and the public locale form. A successful login clears its own counter.
 *
 * State is per process: on a serverless host every instance counts on its own,
 * which still caps one instance's work per window.
 */
const MAX_KEYS = 5000;

type Entry = { count: number; resetAt: number };
const windows = new Map<string, Entry>();

export type LimitResult = { allowed: boolean; retryAfter: number };

export function rateLimit(key: string, limit: number, windowMs: number): LimitResult {
	const now = Date.now();
	const entry = windows.get(key);

	if (!entry || entry.resetAt <= now) {
		// Bound the map so a flood of addresses cannot grow it without limit.
		if (windows.size >= MAX_KEYS) windows.clear();
		windows.set(key, { count: 1, resetAt: now + windowMs });
		return { allowed: true, retryAfter: 0 };
	}

	entry.count += 1;

	if (entry.count > limit) {
		return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
	}

	return { allowed: true, retryAfter: 0 };
}

/** A successful login proves the client is the owner, so it clears the count. */
export function clearRateLimit(key: string): void {
	windows.delete(key);
}
