<script lang="ts">
	import { page } from '$app/state';
	import { DEFAULT_LOCALE, LOCALES, type Locale } from '$lib/i18n';
	import { localePath, stripLocale } from '$lib/i18n/paths';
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
		/** Languages this page exists in. Pages translated in both are the default. */
		translations?: Locale[];
	};

	const OG_LOCALE: Record<Locale, string> = { hu: 'hu_HU', en: 'en_US' };

	let {
		title,
		description,
		type = 'website',
		published,
		modified,
		crumb,
		image,
		person = false,
		tags = [],
		translations = LOCALES
	}: Props = $props();

	// The site answers on one origin in both languages, so the canonical URL is
	// the current path without any query string.
	// `page.data.locale` comes from the layout and is untyped here, so narrow it.
	const locale = $derived<Locale>(page.data.locale === 'en' ? 'en' : 'hu');
	const canonical = $derived(page.url.origin + page.url.pathname);
	const ogImage = $derived(page.url.origin + (image ?? '/og-image.jpg'));
	const summary = $derived(description || tr('site.description'));
	const name = $derived(crumb ?? title);

	// The breadcrumb URLs take the language prefix from the current path, like
	// the canonical, so the English routes can use them later.
	const prefix = $derived(/^\/en(?=\/|$)/.test(page.url.pathname) ? '/en' : '');
	const urlFor = (path: string) => page.url.origin + prefix + path;

	// hreflang links only to versions that exist. A post without a translation
	// lists only its own language, and x-default points to the default one.
	const available = $derived(LOCALES.filter((code) => translations.includes(code)));
	const basePath = $derived(stripLocale(page.url.pathname));
	const alternateUrl = (code: Locale) => page.url.origin + localePath(basePath, code);
	const xDefault = $derived(
		available.includes(DEFAULT_LOCALE) ? DEFAULT_LOCALE : available[0]
	);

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

	{#each available as code (code)}
		<link rel="alternate" hreflang={code} href={alternateUrl(code)} />
	{/each}
	{#if xDefault}
		<link rel="alternate" hreflang="x-default" href={alternateUrl(xDefault)} />
	{/if}

	<!-- Open Graph is what social previews read; Twitter falls back to it for
	     the title, description and image, so only the card type is repeated. -->
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content={site.name} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={summary} />
	<meta property="og:url" content={canonical} />
	<meta property="og:locale" content={OG_LOCALE[locale]} />
	{#each available as code (code)}
		{#if code !== locale}
			<meta property="og:locale:alternate" content={OG_LOCALE[code]} />
		{/if}
	{/each}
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
