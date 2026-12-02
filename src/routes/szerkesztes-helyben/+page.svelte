<script lang="ts">
	import { tr } from '$lib/i18n/ui';
	import { site } from '$lib/data/site';
</script>

<svelte:head>
	<title>{tr('admin.offline.title')} · {site.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap pb-8 pt-10 sm:pt-16">
	<p class="eyebrow">Admin</p>
	<h1 class="text-[clamp(1.7rem,5vw,3rem)]">{tr('admin.offline.title')}</h1>
	<p class="lead mt-4 max-w-[46rem]">{tr('admin.offline.text')}</p>
	<p class="mt-6">
		<a class="text-muted no-underline hover:text-accent" href="/">← {tr('nav.home')}</a>
	</p>
</section>
