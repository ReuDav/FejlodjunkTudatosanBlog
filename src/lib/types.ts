import type { Locale } from '$lib/i18n';

export type PostLang = Locale;

export type PostMeta = {
	slug: string;
	lang: PostLang;
	title: string;
	description: string;
	/** ISO date, YYYY-MM-DD */
	date: string;
	/** ISO date, YYYY-MM-DD. The last text change: `updated` or the API's `updatedAt`; falls back to `date`. */
	modified: string;
	tags: string[];
	minutes: number;
	file: string;
	/** Path of this post's own Open Graph card, or undefined when none exists. */
	ogImage?: string;
};

export type Post = PostMeta & { html: string };

export type PostGroup = {
	slug: string;
	posts: Partial<Record<PostLang, PostMeta>>;
};

export type LocalisedPost = {
	/** The version shown to the reader. */
	post: PostMeta;
	/** True when the requested language was missing and another one is shown. */
	fallback: boolean;
};
