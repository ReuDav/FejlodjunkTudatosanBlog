<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { tr } from '$lib/i18n/ui';
	import { localePath, stripLocale } from '$lib/i18n/paths';
	import { site } from '$lib/data/site';
	import LanguageSwitcher from './LanguageSwitcher.svelte';

	const navItems = [
		{ href: '/rolam', label: 'nav.about' as const },
		{ href: '/projektek', label: 'nav.projects' as const },
		{ href: '/blog', label: 'nav.blog' as const },
		{ href: '/kapcsolat', label: 'nav.contact' as const }
	];

	const path = $derived(stripLocale(page.url.pathname));

	let menuOpen = $state(false);

	afterNavigate(() => {
		menuOpen = false;
	});

	function isActive(href: string) {
		return href === '/blog' ? path.startsWith('/blog') : path === href;
	}
</script>

<svelte:window
	onkeydown={(event) => {
		if (event.key === 'Escape') menuOpen = false;
	}}
/>

<header class="sticky top-0 z-30 border-b border-line bg-paper">
	<div class="wrap flex min-h-[3.6rem] items-center gap-2">
		<a
			class="mr-auto truncate font-display text-[0.82rem] tracking-[-0.01em] no-underline hover:text-accent xs:text-[0.95rem] sm:text-[1.05rem]"
			href={localePath('/', page.data.locale)}
		>
			{site.name}
		</a>

		<nav class="mr-1 hidden gap-5 text-[0.9rem] md:flex lg:gap-6" aria-label={tr('nav.label')}>
			{#each navItems as item (item.href)}
				<a
					class="border-b py-1 no-underline {isActive(item.href)
						? 'border-ink text-ink'
						: 'border-transparent text-ink-soft hover:border-ink hover:text-ink'}"
					href={localePath(item.href, page.data.locale)}
					aria-current={isActive(item.href) ? 'page' : undefined}
				>
					{tr(item.label)}
				</a>
			{/each}
		</nav>

		<div class="flex items-center gap-1.5">
			<LanguageSwitcher onopen={() => (menuOpen = false)} />

			<button
				class="grid size-9 place-items-center rounded border border-line bg-transparent md:hidden"
				type="button"
				aria-expanded={menuOpen}
				aria-controls="mobile-nav"
				aria-label={menuOpen ? tr('menu.close') : tr('menu.open')}
				onclick={() => (menuOpen = !menuOpen)}
			>
				<span class="relative block h-3 w-4" aria-hidden="true">
					<span
						class="absolute inset-x-0 h-[1.5px] bg-ink transition-all {menuOpen
							? 'top-[5px] rotate-45'
							: 'top-0'}"
					></span>
					<span
						class="absolute inset-x-0 top-[5px] h-[1.5px] bg-ink transition-opacity {menuOpen
							? 'opacity-0'
							: 'opacity-100'}"
					></span>
					<span
						class="absolute inset-x-0 h-[1.5px] bg-ink transition-all {menuOpen
							? 'top-[5px] -rotate-45'
							: 'top-[10px]'}"
					></span>
				</span>
			</button>
		</div>
	</div>

	{#if menuOpen}
		<div class="absolute inset-x-0 top-full border-b border-line bg-paper md:hidden">
			<nav id="mobile-nav" class="wrap flex flex-col" aria-label={tr('nav.label')}>
				{#each navItems as item (item.href)}
					<a
						class="border-b border-line py-3.5 text-[1rem] no-underline last:border-b-0 {isActive(item.href)
							? 'text-accent'
							: 'text-ink'}"
						href={localePath(item.href, page.data.locale)}
						aria-current={isActive(item.href) ? 'page' : undefined}
						onclick={() => (menuOpen = false)}
					>
						{tr(item.label)}
					</a>
				{/each}
			</nav>
		</div>
	{/if}
</header>
