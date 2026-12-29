<script lang="ts">
	import { tr } from '$lib/i18n/ui';
	import { site } from '$lib/data/site';
	import { projects } from '$lib/data/projects';
	import Seo from '$lib/components/Seo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title={`${tr('projects.title')} · ${site.name}`} description={tr('projects.intro')} />

<section class="wrap pb-8 pt-10 sm:pt-16">
	<p class="eyebrow">{site.name}</p>
	<h1 class="text-[clamp(1.7rem,5vw,3rem)]">{tr('projects.title')}</h1>
	<p class="lead mt-4">{tr('projects.intro')}</p>
</section>

<section class="section">
	<div class="wrap">
		<ul class="flex flex-col">
			{#each projects as project (project.name)}
				<li>
					{#if project.downloads}
						<div class="flex flex-col gap-1 border-b border-line py-5">
							<span class="font-display text-[1.1rem] sm:text-[1.25rem]">{project.name}</span>
							<span class="max-w-[42rem] text-[0.93rem] text-ink-soft"
								>{project.description[data.locale]}</span
							>
							<span class="mt-2 flex flex-wrap gap-1.5">
								{#each project.tags as tag (tag)}
									<span class="tag">{tag}</span>
								{/each}
							</span>
							<div class="mt-3 flex flex-wrap gap-3">
								{#each project.downloads as file (file.href)}
									<a class="btn" href={file.href} download>{tr('projects.download')}: {file.label}</a>
								{/each}
							</div>
						</div>
					{:else}
						<a
							class="group flex flex-col gap-1 border-b border-line py-5 text-inherit no-underline hover:text-inherit"
							href={project.href}
							rel="noopener noreferrer"
						>
							<span class="flex items-baseline justify-between gap-4">
								<span
									class="font-display text-[1.1rem] group-hover:text-accent sm:text-[1.25rem]"
									>{project.name}</span
								>
								<span class="text-[0.85rem] text-muted" aria-hidden="true">↗</span>
							</span>
							<span class="max-w-[42rem] text-[0.93rem] text-ink-soft"
								>{project.description[data.locale]}</span
							>
							<span class="mt-2 flex flex-wrap gap-1.5">
								{#each project.tags as tag (tag)}
									<span class="tag">{tag}</span>
								{/each}
							</span>
						</a>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
</section>
