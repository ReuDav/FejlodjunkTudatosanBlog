import { page } from '$app/state';
import { t, formatDate, type MessageKey } from './index';

/** Translate with the locale the server resolved for the current page. */
export function tr(key: MessageKey, params?: Record<string, string | number>): string {
	return t(page.data.locale, key, params);
}

export function trDate(isoDate: string): string {
	return formatDate(page.data.locale, isoDate);
}
