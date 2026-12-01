<script lang="ts">
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const isLoginPage = $derived(page.url.pathname === '/admin/login');
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if isLoginPage}
	{@render children()}
{:else}
	<header class="sticky top-0 z-30 bg-ink text-paper">
		<div class="wrap flex min-h-[3.2rem] flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
			<div class="flex items-center gap-2 font-mono text-[0.75rem] uppercase tracking-[0.12em]">
				<span class="size-[7px] rounded-full bg-accent-soft" aria-hidden="true"></span>
				<span>Admin</span>
			</div>
			<nav class="flex flex-wrap items-center gap-4 text-[0.85rem]">
				<a class="text-paper/80 no-underline hover:text-paper hover:underline" href="/admin">Bejegyzések</a>
				<a class="text-paper/80 no-underline hover:text-paper hover:underline" href="/blog"
					>Oldal megtekintése</a
				>
				<form method="POST" action="/admin/logout" class="m-0">
					<button
						class="rounded border border-paper/35 bg-transparent px-3 py-1 text-[0.8rem] text-paper hover:border-paper hover:bg-paper/10"
						type="submit">Kilépés</button
					>
				</form>
			</nav>
		</div>
	</header>

	{@render children()}
{/if}
