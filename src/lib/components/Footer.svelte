<script lang="ts">
	import { tr } from '$lib/i18n/ui';
	import { site } from '$lib/data/site';

	const year = new Date().getFullYear();
</script>

<footer class="border-t border-line bg-paper-soft">
	<div class="wrap flex flex-col gap-6 py-10 sm:flex-row sm:items-start sm:justify-between">
		<div>
			<p class="mb-1 font-display text-[1.05rem]">{site.name}</p>
			<p class="text-[0.82rem] text-muted">{tr('footer.note')}</p>
		</div>

		<div class="flex flex-wrap gap-x-5 gap-y-2 text-[0.88rem]">
			<a class="no-underline text-ink-soft hover:text-accent" href="mailto:{site.email}">{site.email}</a>
			<a class="no-underline text-ink-soft hover:text-accent" href={site.github} rel="noreferrer">GitHub</a>
			<a class="no-underline text-ink-soft hover:text-accent" href={site.linkedin} rel="noreferrer"
				>LinkedIn</a
			>
			<a class="no-underline text-ink-soft hover:text-accent" href="#top">{tr('footer.top')} ↑</a>
		</div>
	</div>
	<p class="wrap pb-8 text-[0.8rem] text-muted">© {year} · {site.name}</p>
</footer>
