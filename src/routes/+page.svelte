<script lang="ts">
	import { tr } from '$lib/i18n/ui';
	import { site } from '$lib/data/site';
	import PostCard from '$lib/components/PostCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{site.name} · {tr('site.tagline')}</title>
</svelte:head>

<section class="wrap pb-10 pt-12 sm:pb-14 sm:pt-20">
	<p class="eyebrow">{tr('hero.eyebrow')}</p>
	<h1 class="max-w-[24ch] text-[clamp(1.7rem,5vw,3.2rem)]">{tr('hero.title')}</h1>
	<p class="lead mt-4">{tr('hero.intro')}</p>

	<div class="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[0.92rem]">
		<a class="border-b border-line-strong pb-0.5 no-underline hover:border-accent" href="/blog"
			>{tr('hero.cta.blog')} →</a
		>
		<a class="border-b border-line-strong pb-0.5 no-underline hover:border-accent" href="/rolam"
			>{tr('nav.about')} →</a
		>
		<a class="border-b border-line-strong pb-0.5 no-underline hover:border-accent" href="/projektek"
			>{tr('nav.projects')} →</a
		>
		<a class="border-b border-line-strong pb-0.5 no-underline hover:border-accent" href="/kapcsolat"
			>{tr('nav.contact')} →</a
		>
	</div>
</section>

<section class="section">
	<div class="wrap">
		<div class="flex flex-wrap items-baseline justify-between gap-3">
			<h2 class="text-[clamp(1.3rem,3vw,1.9rem)]">{tr('latest.title')}</h2>
			{#if data.total > 0}
				<a class="text-[0.88rem] no-underline text-muted hover:text-accent" href="/blog"
					>{tr('latest.more')} →</a
				>
			{/if}
		</div>

		{#if data.latest.length === 0}
			<p class="mt-4 text-muted">{tr('blog.emptyAll')}</p>
		{:else}
			<div class="mt-3">
				{#each data.latest as item (item.post.slug)}
					<PostCard post={item.post} fallback={item.fallback} />
				{/each}
			</div>
		{/if}
	</div>
</section>
