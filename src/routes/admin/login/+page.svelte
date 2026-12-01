<script lang="ts">
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Admin belépés</title>
</svelte:head>

<div class="grid min-h-screen place-items-center px-3 py-8">
	<div class="w-full max-w-[24rem] rounded-lg border border-line bg-surface p-6 shadow-xl sm:p-8">
		<p class="eyebrow mb-2">Admin</p>
		<h1 class="text-[1.7rem]">Belépés</h1>
		<p class="mb-5 mt-1 text-[0.88rem] text-muted">Csak az oldal tulajdonosa írhat bejegyzést.</p>

		{#if form?.error}
			<p class="mb-4 rounded-md border border-[#e8c3b5] bg-[#fbe9e3] px-3.5 py-2.5 text-[0.85rem] text-[#7a2f12]" role="alert">
				{form.error}
			</p>
		{/if}

		{#if !data.configured}
			<p class="mb-4 rounded-md border border-[#e8c3b5] bg-[#fbe9e3] px-3.5 py-2.5 text-[0.85rem] text-[#7a2f12]" role="alert">
				Nincs beállítva jelszó. Másold a <code class="font-mono">.env.example</code> fájlt
				<code class="font-mono">.env</code>-re, és adj meg <code class="font-mono">ADMIN_USERNAME</code>,
				<code class="font-mono">ADMIN_PASSWORD</code> és <code class="font-mono">AUTH_SECRET</code> értéket.
			</p>
		{/if}

		<form method="POST" class="flex flex-col">
			<input type="hidden" name="next" value={data.next} />

			<label class="mb-1 font-mono text-[0.7rem] uppercase tracking-[0.08em] text-muted" for="username"
				>Felhasználónév</label
			>
			<input
				class="mb-4 rounded-md border border-line-strong bg-paper px-3 py-2.5 text-[0.95rem]"
				id="username"
				name="username"
				autocomplete="username"
				required
				value={form?.username ?? ''}
			/>

			<label class="mb-1 font-mono text-[0.7rem] uppercase tracking-[0.08em] text-muted" for="password"
				>Jelszó</label
			>
			<input
				class="mb-5 rounded-md border border-line-strong bg-paper px-3 py-2.5 text-[0.95rem]"
				id="password"
				name="password"
				type="password"
				autocomplete="current-password"
				required
			/>

			<button class="btn justify-center" type="submit">Belépés</button>
		</form>

		<p class="mt-5 text-center text-[0.85rem]">
			<a class="text-muted no-underline hover:text-accent" href="/">← Vissza az oldalra</a>
		</p>
	</div>
</div>
