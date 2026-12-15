<script lang="ts">
	import { tr } from '$lib/i18n/ui';
	import { localePath } from '$lib/i18n/paths';
	import { site } from '$lib/data/site';
	import PostCard from '$lib/components/PostCard.svelte';
	import ModelViewer from '$lib/components/ModelViewer.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title={`${site.name} · ${tr('site.tagline')}`} />

<section class="wrap pb-10 pt-12 sm:pb-14 sm:pt-20">
	<div
		class="grid items-center gap-8 sm:gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_21rem]"
	>
		<div>
			<p class="eyebrow">{tr('hero.eyebrow')}</p>
			<h1 class="max-w-[24ch] text-[clamp(1.7rem,5vw,3.2rem)]">{tr('hero.title')}</h1>
			<p class="lead mt-4">{tr('hero.intro')}</p>

			<!-- A landmark of its own, and a list so screen readers announce four
			     links instead of eleven loose words. The arrows are decoration. -->
			<nav class="mt-7" aria-label={tr('hero.links.label')}>
				<ul class="flex flex-wrap gap-x-6 gap-y-2 text-[0.92rem]">
					<li>
						<a class="border-b border-line-strong pb-0.5 no-underline hover:border-accent" href={localePath('/blog', data.locale)}
							>{tr('hero.cta.blog')} <span aria-hidden="true">→</span></a
						>
					</li>
					<li>
						<a class="border-b border-line-strong pb-0.5 no-underline hover:border-accent" href={localePath('/rolam', data.locale)}
							>{tr('nav.about')} <span aria-hidden="true">→</span></a
						>
					</li>
					<li>
						<a
							class="border-b border-line-strong pb-0.5 no-underline hover:border-accent"
							href={localePath('/projektek', data.locale)}
							>{tr('nav.projects')} <span aria-hidden="true">→</span></a
						>
					</li>
					<li>
						<a
							class="border-b border-line-strong pb-0.5 no-underline hover:border-accent"
							href={localePath('/kapcsolat', data.locale)}
							>{tr('nav.contact')} <span aria-hidden="true">→</span></a
						>
					</li>
				</ul>
			</nav>
		</div>

		<!-- Decorative potted plant: a hover or a held finger speeds the spin up.
		     It comes after the heading and copy in the DOM, so the reading order
		     stays text-first on a phone, and it is hidden from assistive tech. -->
		<div
			class="mx-auto aspect-square w-full max-w-[16rem] sm:max-w-[19rem] lg:max-w-[21rem] lg:justify-self-end"
			aria-hidden="true"
		>
			<ModelViewer />
		</div>
	</div>
</section>

<section class="section">
	<div class="wrap">
		<div class="flex flex-wrap items-baseline justify-between gap-3">
			<h2 class="text-[clamp(1.3rem,3vw,1.9rem)]">{tr('latest.title')}</h2>
			{#if data.total > 0}
				<a class="text-[0.88rem] no-underline text-muted hover:text-accent" href={localePath('/blog', data.locale)}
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
