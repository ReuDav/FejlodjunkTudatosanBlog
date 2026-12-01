<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { tr } from '$lib/i18n/ui';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';

	let { children } = $props();

	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));
</script>

<svelte:head>
	<meta name="description" content={tr('site.description')} />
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
