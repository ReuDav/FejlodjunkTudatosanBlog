<script lang="ts">
	import { page } from '$app/state';
	import { tr } from '$lib/i18n/ui';
	import { DEFAULT_LOCALE, LOCALES } from '$lib/i18n';

	let { onopen }: { onopen?: () => void } = $props();

	let dialog: HTMLDialogElement | undefined = $state();

	const activeLocale = $derived(page.data.locale ?? DEFAULT_LOCALE);
	const redirectTo = $derived(page.url.pathname + page.url.search);

	function openDialog() {
		onopen?.();
		dialog?.showModal();
	}

	function closeDialog() {
		dialog?.close();
	}

	function onBackdropClick(event: MouseEvent) {
		if (event.target === dialog) closeDialog();
	}
</script>

<button
	class="inline-flex h-9 items-center gap-1 rounded border border-line bg-transparent px-2.5 font-mono text-[0.7rem] tracking-[0.06em] text-ink hover:border-line-strong"
	type="button"
	onclick={openDialog}
	aria-haspopup="dialog"
	aria-label="{activeLocale.toUpperCase()}, {tr('lang.open')}"
>
	<span>{activeLocale.toUpperCase()}</span>
	<span class="text-[0.55rem] text-muted" aria-hidden="true">▾</span>
</button>

<dialog
	bind:this={dialog}
	class="m-auto w-[min(22rem,calc(100vw-1.5rem))] max-w-none rounded-lg border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]"
	aria-labelledby="lang-dialog-title"
	onclick={onBackdropClick}
	onkeydown={(event) => {
		if (event.key === 'Escape') closeDialog();
	}}
>
	<div class="relative p-5 xs:p-6">
		<button
			class="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded border-0 bg-transparent text-[1.15rem] leading-none text-muted hover:bg-paper-soft hover:text-ink"
			type="button"
			onclick={closeDialog}
			aria-label={tr('lang.close')}
		>
			<svg
				class="size-4"
				viewBox="0 0 16 16"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d="M4 4l8 8M12 4l-8 8" />
			</svg>
		</button>

		<h2 id="lang-dialog-title" class="mb-1 text-[1.3rem]">{tr('lang.title')}</h2>
		<p class="mb-5 max-w-[28ch] text-[0.88rem] text-muted">{tr('lang.hint')}</p>

		<ul class="flex flex-col gap-2">
			{#each LOCALES as code (code)}
				<li>
					<form method="POST" action="/locale">
						<input type="hidden" name="redirectTo" value={redirectTo} />
						<button
							type="submit"
							name="locale"
							value={code}
							lang={code}
							class="flex w-full items-center gap-3 rounded-md border px-3.5 py-3 text-left text-[0.95rem] {activeLocale ===
							code
								? 'border-accent bg-accent-soft'
								: 'border-line bg-paper hover:border-line-strong hover:bg-paper-soft'}"
							aria-current={activeLocale === code ? 'true' : undefined}
						>
							<span class="min-w-7 font-mono text-[0.68rem] tracking-[0.06em] text-muted"
								>{code.toUpperCase()}</span
							>
							<span class="flex-1">{code === 'hu' ? 'Magyar' : 'English'}</span>
							{#if activeLocale === code}
								<span class="text-[0.8rem] text-accent" aria-hidden="true">✓</span>
							{/if}
						</button>
					</form>
				</li>
			{/each}
		</ul>
	</div>
</dialog>
