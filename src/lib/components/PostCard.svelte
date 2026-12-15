<script lang="ts">
	import { page } from '$app/state';
	import { tr, trDate } from '$lib/i18n/ui';
	import { localePath } from '$lib/i18n/paths';
	import type { PostMeta } from '$lib/types';

	let {
		post,
		fallback = false,
		level = 3
	}: { post: PostMeta; fallback?: boolean; level?: 2 | 3 } = $props();

	const headingTag = $derived(level === 2 ? 'h2' : 'h3');
	const href = $derived(localePath(`/blog/${post.slug}`, page.data.locale));
</script>

<article class="flex flex-col gap-1 border-b border-line py-5">
	<div class="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[0.7rem] tracking-[0.03em] text-muted">
		<time datetime={post.date}>{trDate(post.date)}</time>
		<span aria-hidden="true">·</span>
		<span>{tr('blog.readingTime', { minutes: post.minutes })}</span>
		{#if fallback}
			<span class="rounded border border-accent-soft px-1.5 text-accent">{post.lang.toUpperCase()}</span>
		{/if}
	</div>

	<svelte:element this={headingTag} class="text-[1.2rem] sm:text-[1.4rem]">
		<a class="no-underline hover:text-accent" {href}>{post.title}</a>
	</svelte:element>

	{#if post.description}
		<p class="mt-1 max-w-[36rem] text-[0.95rem] text-ink-soft">{post.description}</p>
	{/if}

	<div class="mt-3 flex flex-wrap items-center justify-between gap-3">
		<div class="flex flex-wrap gap-1.5">
			{#each post.tags as tag (tag)}
				<span class="tag">{tag}</span>
			{/each}
		</div>
		<a class="whitespace-nowrap text-[0.88rem] no-underline hover:text-accent" {href}
			>{tr('blog.readMore')} →</a
		>
	</div>
</article>
