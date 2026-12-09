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
		tags?: string[];
	};

	let { title, description, type = 'website', published, tags = [] }: Props = $props();

	// The site answers on one origin in both languages, so the canonical URL is
	// the current path without any query string.
	const canonical = $derived(page.url.origin + page.url.pathname);
	const ogImage = $derived(`${page.url.origin}/og-image.jpg`);
	const summary = $derived(description || tr('site.description'));

	// Structured data for the search result. Only posts get it, and `<` is
	// escaped so a title can never close the script element early.
	const structured = $derived(
		type === 'article'
			? JSON.stringify({
					'@context': 'https://schema.org',
					'@type': 'BlogPosting',
					headline: title,
					datePublished: published ? `${published}T00:00:00Z` : undefined,
					image: ogImage,
					author: { '@type': 'Person', name: site.author },
					mainEntityOfPage: canonical,
					inLanguage: page.data.locale
				}).replace(/</g, '\\u003c')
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
	{/if}
</svelte:head>
