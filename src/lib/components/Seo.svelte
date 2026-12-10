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
		/** Plain page name for the trail and the headline. Defaults to `title`. */
		crumb?: string;
		/** Path of this page's own image. Defaults to the site card. */
		image?: string;
		/** Add a Person block for the author, with the links from `site`. */
		person?: boolean;
		tags?: string[];
	};

	let {
		title,
		description,
		type = 'website',
		published,
		modified,
		crumb,
		image,
		person = false,
		tags = []
	}: Props = $props();

	// The site answers on one origin in both languages, so the canonical URL is
	// the current path without any query string.
	const canonical = $derived(page.url.origin + page.url.pathname);
	const ogImage = $derived(page.url.origin + (image ?? '/og-image.jpg'));
	const summary = $derived(description || tr('site.description'));
	const name = $derived(crumb ?? title);

	// The breadcrumb URLs take the language prefix from the current path, like
	// the canonical, so the English routes can use them later.
	const prefix = $derived(/^\/en(?=\/|$)/.test(page.url.pathname) ? '/en' : '');
	const urlFor = (path: string) => page.url.origin + prefix + path;

	/** ISO date as a schema.org date-time, or undefined when there is no date. */
	const iso = (date?: string) => (date ? `${date}T00:00:00Z` : undefined);

	function escapeJson(value: unknown): string {
		return JSON.stringify(value).replace(/</g, '\\u003c');
	}

	// Structured data for the search result: a post gets the article and the
	// breadcrumb trail, the about page gets the author. `<` is escaped so a title
	// can never close the script element early. The blocks sit in one script as an
	// array, which is valid JSON-LD.
	const jsonLd = $derived.by(() => {
		const blocks: Record<string, unknown>[] = [];

		if (type === 'article') {
			blocks.push(
				{
					'@context': 'https://schema.org',
					'@type': 'BlogPosting',
					headline: name,
					datePublished: iso(published),
					dateModified: iso(modified ?? published),
					image: ogImage,
					// The about page is the author's public page.
					author: { '@type': 'Person', name: site.author, url: urlFor('/rolam') },
					publisher: { '@type': 'Organization', name: site.name, url: page.url.origin },
					mainEntityOfPage: canonical,
					inLanguage: page.data.locale
				},
				{
					'@context': 'https://schema.org',
					'@type': 'BreadcrumbList',
					itemListElement: [
						{ name: tr('nav.home'), url: urlFor('/') },
						{ name: tr('blog.title'), url: urlFor('/blog') },
						{ name, url: canonical }
					].map((item, index) => ({
						'@type': 'ListItem',
						position: index + 1,
						name: item.name,
						item: item.url
					}))
				}
			);
		}

		// The profile links in `sameAs` tie the author name to the outside
		// accounts, so the search engine reads them as one person.
		if (person) {
			blocks.push({
				'@context': 'https://schema.org',
				'@type': 'Person',
				name: site.author,
				email: site.email,
				url: urlFor('/rolam'),
				sameAs: [site.github, site.linkedin]
			});
		}

		return escapeJson(blocks);
	});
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
	<meta property="og:image:alt" content={type === 'article' ? name : site.name} />
	<meta name="twitter:card" content="summary_large_image" />

	{#if type === 'article'}
		{#if published}
			<meta property="article:published_time" content={iso(published)} />
		{/if}
		{#each tags as tag (tag)}
			<meta property="article:tag" content={tag} />
		{/each}
	{/if}

	{#if type !== 'website' || person}
		{@html `<script type="application/ld+json">${jsonLd}</script>`}
	{/if}
</svelte:head>
