<script lang="ts">
	import { page } from '$app/state';
	import { tr } from '$lib/i18n/ui';
	import { site } from '$lib/data/site';

	type Props = {
		/** The complete title. Pages compose it, so nothing is appended twice. */
		title: string;
		description?: string;
		type?: 'website' | 'article';
		/** ISO date (YYYY-MM-DD) of a post. */
		published?: string;
		/** ISO date (YYYY-MM-DD) of the last text change. Defaults to `published`. */
		modified?: string;
		/** Plain page name for the breadcrumb trail. Defaults to `title`. */
		crumb?: string;
		tags?: string[];
	};

	let {
		title,
		description,
		type = 'website',
		published,
		modified,
		crumb,
		tags = []
	}: Props = $props();

	// The site answers on one origin in both languages, so the canonical URL is
	// the current path without any query string.
	const canonical = $derived(page.url.origin + page.url.pathname);
	const ogImage = $derived(`${page.url.origin}/og-image.jpg`);
	const summary = $derived(description || tr('site.description'));
	// The about page is the author's public page, so it serves as the author URL.
	const authorUrl = $derived(`${page.url.origin}/rolam`);
	// English will live under a path prefix and Hungarian stays at the root. The
	// prefix is read from the current path, like the canonical, so the URLs below
	// follow the language automatically once the prefix routes exist.
	const langPrefix = $derived(/^\/en(?=\/|$)/.test(page.url.pathname) ? '/en' : '');
	const homeUrl = $derived(`${page.url.origin}${langPrefix}/`);
	const blogUrl = $derived(`${page.url.origin}${langPrefix}/blog`);

	function escapeJson(value: object): string {
		return JSON.stringify(value).replace(/</g, '\\u003c');
	}

	// Structured data for the search result. Only posts get it, and `<` is
	// escaped so a title can never close the script element early.
	const structured = $derived(
		type === 'article'
			? escapeJson({
					'@context': 'https://schema.org',
					'@type': 'BlogPosting',
					headline: title,
					datePublished: published ? `${published}T00:00:00Z` : undefined,
					dateModified:
						modified || published ? `${modified ?? published}T00:00:00Z` : undefined,
					image: ogImage,
					author: { '@type': 'Person', name: site.author, url: authorUrl },
					publisher: {
						'@type': 'Organization',
						name: site.name,
						url: page.url.origin
					},
					mainEntityOfPage: canonical,
					inLanguage: page.data.locale
				})
			: ''
	);

	// Breadcrumb trail for the search result: home → blog → post.
	const breadcrumbs = $derived(
		type === 'article'
			? escapeJson({
					'@context': 'https://schema.org',
					'@type': 'BreadcrumbList',
					itemListElement: [
						{ name: tr('nav.home'), url: homeUrl },
						{ name: tr('blog.title'), url: blogUrl },
						{ name: crumb || title, url: canonical }
					].map((item, index) => ({
						'@type': 'ListItem',
						position: index + 1,
						name: item.name,
						item: item.url
					}))
				})
			: ''
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={summary} />
	<link rel="canonical" href={canonical} />

	<!-- Open Graph is what social previews read; Twitter falls back to it for
	     the title, description and image, so only the card type is repeated. -->
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content={site.name} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={summary} />
	<meta property="og:url" content={canonical} />
	<meta property="og:locale" content={page.data.locale === 'hu' ? 'hu_HU' : 'en_US'} />
	<meta property="og:image" content={ogImage} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={type === 'article' ? title : site.name} />
	<meta name="twitter:card" content="summary_large_image" />

	{#if type === 'article'}
		{#if published}
			<meta property="article:published_time" content={`${published}T00:00:00Z`} />
		{/if}
		{#each tags as tag (tag)}
			<meta property="article:tag" content={tag} />
		{/each}
		{@html `<script type="application/ld+json">${structured}</script>`}
		{@html `<script type="application/ld+json">${breadcrumbs}</script>`}
	{/if}
</svelte:head>
