import type { Locale } from '$lib/i18n';

export type PostLang = Locale;

export type PostMeta = {
	slug: string;
	lang: PostLang;
	title: string;
	description: string;
	/** ISO date, YYYY-MM-DD */
	date: string;
	/**
	 * ISO date, YYYY-MM-DD. The date of the last text change: the `updated`
	 * frontmatter key, or the API's `updatedAt`. Falls back to `date`, so a
	 * deploy never looks like an edit.
	 */
	modified: string;
	tags: string[];
	minutes: number;
	file: string;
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
