<script lang="ts">
	import { tr } from '$lib/i18n/ui';
	import { site } from '$lib/data/site';
	import { skillGroups } from '$lib/data/skills';
	import Seo from '$lib/components/Seo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title={`${tr('nav.about')} · ${site.name}`} description={tr('about.p1')} person />

<section class="wrap pb-8 pt-10 sm:pt-16">
	<p class="eyebrow">{site.name}</p>
	<h1 class="text-[clamp(1.7rem,5vw,3rem)]">{tr('about.title')}</h1>
	<p class="lead mt-4">{tr('about.p1')}</p>
</section>

<section class="section">
	<div class="wrap">
		<p class="max-w-[42rem] text-ink-soft">{tr('about.p2')}</p>

		<h2 class="mt-10 font-mono text-[0.72rem] uppercase tracking-[0.12em] text-muted"
			>{tr('skills.title')}</h2
		>

		<div class="mt-4 grid grid-cols-1 gap-7 xs:grid-cols-2 lg:grid-cols-3">
			{#each skillGroups as group (group.title())}
				<div class="min-w-0">
					<p class="mb-1.5 font-display text-[1.05rem] text-ink">{group.title()}</p>
					<ul class="text-[0.92rem] text-ink-soft">
						{#each group.items[data.locale] as item (item)}
							<li class="border-b border-line py-1.5 last:border-b-0">{item}</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	</div>
</section>
