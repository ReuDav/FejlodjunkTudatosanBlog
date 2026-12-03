<script lang="ts">
	import { tr } from '$lib/i18n/ui';
	import { site } from '$lib/data/site';
</script>

<svelte:head>
	<title>{tr('contact.title')} · {site.name}</title>
	<meta name="description" content={tr('contact.intro')} />
</svelte:head>

<section class="wrap pb-8 pt-10 sm:pt-16">
	<p class="eyebrow">{site.name}</p>
	<h1 class="text-[clamp(1.7rem,5vw,3rem)]">{tr('contact.title')}</h1>
	<p class="lead mt-4">{tr('contact.intro')}</p>
</section>

<section class="section">
	<div class="wrap">
		<ul class="mb-5 flex flex-col">
			<li class="border-b border-line">
				<a class="block py-3.5 text-[0.98rem] no-underline hover:text-accent" href="mailto:{site.email}"
					>{site.email}</a
				>
			</li>
			<li class="border-b border-line">
				<a
					class="block py-3.5 text-[0.98rem] no-underline hover:text-accent"
					href={site.github}
					rel="noopener noreferrer">GitHub</a
				>
			</li>
			<li class="border-b border-line">
				<a
					class="block py-3.5 text-[0.98rem] no-underline hover:text-accent"
					href={site.linkedin}
					rel="noopener noreferrer">LinkedIn</a
				>
			</li>
		</ul>
		<p class="text-[0.85rem] text-muted">{site.location}</p>
	</div>
</section>
