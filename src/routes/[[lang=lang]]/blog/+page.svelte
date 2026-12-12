<script lang="ts">
	import { tr } from '$lib/i18n/ui';
	import PostCard from '$lib/components/PostCard.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title={`${tr('blog.title')} · ${tr('site.tagline')}`} description={tr('blog.intro')} />

<section class="wrap pb-6 pt-10 sm:pt-16">
	<p class="eyebrow">{tr('blog.title')}</p>
	<h1 class="text-[clamp(1.7rem,5vw,3rem)]">{tr('blog.title')}</h1>
	<p class="lead mt-4">{tr('blog.intro')}</p>
	{#if data.total > 0}
		<p class="mt-5 font-mono text-[0.72rem] uppercase tracking-[0.06em] text-muted">
			{tr('blog.count', { count: data.total })}
		</p>
	{/if}
</section>

<section class="wrap pb-14">
	{#if data.posts.length === 0}
		<p class="text-muted">{tr('blog.empty')}</p>
	{:else}
		<div class="border-t border-line">
			{#each data.posts as item (item.post.slug)}
				<PostCard post={item.post} fallback={item.fallback} level={2} />
			{/each}
		</div>
	{/if}
</section>
