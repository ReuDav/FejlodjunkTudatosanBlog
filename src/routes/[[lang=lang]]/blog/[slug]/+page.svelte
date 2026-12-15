<script lang="ts">
	import { tr, trDate } from '$lib/i18n/ui';
	import { localePath } from '$lib/i18n/paths';
	import Seo from '$lib/components/Seo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo
	title={`${data.post.title} · ${tr('blog.title')}`}
	description={data.post.description}
	type="article"
	published={data.post.date}
	modified={data.post.modified}
	crumb={data.post.title}
	image={data.post.ogImage}
	tags={data.post.tags}
	translations={data.translations}
/>

<article class="wrap pb-16 pt-8 sm:pt-12">
	<a class="mb-7 inline-block text-[0.88rem] text-muted no-underline hover:text-accent" href={localePath('/blog', data.locale)}
		>← {tr('blog.back')}</a
	>

	<header class="mb-7 border-b border-line pb-6">
		<div class="mb-3 flex flex-wrap gap-2 font-mono text-[0.7rem] tracking-[0.04em] text-muted">
			<time datetime={data.post.date}>{trDate(data.post.date)}</time>
			<span aria-hidden="true">·</span>
			<span>{tr('blog.readingTime', { minutes: data.post.minutes })}</span>
		</div>

		<!-- Only a real correction shows the line; a fresh post repeats its date. -->
		{#if data.post.modified > data.post.date}
			<p class="mb-3 font-mono text-[0.7rem] tracking-[0.04em] text-muted">
				{tr('blog.updated')}: <time datetime={data.post.modified}>{trDate(data.post.modified)}</time>
			</p>
		{/if}

		<h1 class="max-w-[24ch] text-[clamp(1.6rem,4.6vw,2.7rem)]">{data.post.title}</h1>

		{#if data.post.description}
			<p class="lead mt-3">{data.post.description}</p>
		{/if}

		{#if data.post.tags.length > 0}
			<ul class="mt-4 flex flex-wrap gap-1.5" aria-label={tr('blog.tags')}>
				{#each data.post.tags as tag (tag)}
					<li><span class="tag">{tag}</span></li>
				{/each}
			</ul>
		{/if}
	</header>

	{#if data.fallback}
		<p class="mb-7 rounded-md border border-accent-soft bg-accent-soft px-4 py-3 text-[0.88rem] text-[#6b3418]">
			{tr('blog.fallback')}
		</p>
	{/if}

	<div class="prose">
		{@html data.post.html}
	</div>

	<footer class="mt-10 border-t border-line pt-6">
		<a class="btn btn-ghost" href={localePath('/blog', data.locale)}>← {tr('blog.back')}</a>
	</footer>
</article>
