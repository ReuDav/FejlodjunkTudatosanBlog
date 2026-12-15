<script lang="ts">
	import { onMount } from 'svelte';
	import '../app.css';
	import { page } from '$app/state';
	import { tr } from '$lib/i18n/ui';
	import { localePath } from '$lib/i18n/paths';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));

	onMount(() => {
		if (!data.speedInsights) return;

		// Real-user Core Web Vitals (LCP, INP, CLS) from production traffic. The
		// package loads /_vercel/speed-insights/script.js and posts to the same
		// origin, so the CSP needs no new source, and importing it dynamically
		// keeps it out of the bundle everywhere else.
		void import('@vercel/speed-insights/sveltekit').then(({ injectSpeedInsights }) =>
			injectSpeedInsights()
		);
	});
</script>

<svelte:head>
	<link rel="alternate" type="application/rss+xml" title={tr('site.tagline')} href={localePath('/rss.xml', page.data.locale)} />
</svelte:head>

<div id="top"></div>

<a
	class="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
	href="#main">{tr('skip.toContent')}</a
>

{#if !isAdmin}
	<Header />
{/if}

<main id="main" tabindex="-1" class="min-h-[60vh]">
	{@render children()}
</main>

{#if !isAdmin}
	<Footer />
{/if}
