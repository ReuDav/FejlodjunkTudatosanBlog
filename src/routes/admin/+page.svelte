<script lang="ts">
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const groups = $derived(data.groups);
	const images = $derived(data.images);
	const totalFiles = $derived(
		groups.reduce((sum, group) => sum + Object.keys(group.posts).length, 0)
	);

	const field =
		'mt-1.5 w-full rounded-md border border-line-strong bg-paper px-3 py-2 text-[0.9rem] text-ink';
	const label =
		'mt-4 block font-mono text-[0.7rem] uppercase tracking-[0.07em] text-muted first:mt-0';
	const hint = 'mt-1.5 text-[0.8rem] leading-snug text-muted';
	const card = 'rounded-lg border border-line bg-surface p-5';
</script>

<svelte:head>
	<title>Admin · Bejegyzések</title>
</svelte:head>

<div class="wrap py-8">
	<h1 class="text-[clamp(1.4rem,4vw,1.9rem)]">Bejegyzések</h1>
	<p class="mb-7 mt-1 max-w-[42rem] text-[0.9rem] text-muted">
		Tölts fel markdown vagy szöveges fájlt. A feltöltés után a bejegyzés azonnal megjelenik a
		nyilvános blogon, gyorsítótár nélkül.
	</p>

	{#if form?.success}
		<p class="mb-4 rounded-md border border-[#c5ddc0] bg-[#eaf3e8] px-4 py-3 text-[0.88rem] text-[#2c5226]" role="status">
			{form.success}
		</p>
	{/if}
	{#if form?.error}
		<p class="mb-4 rounded-md border border-[#e8c3b5] bg-[#fbe9e3] px-4 py-3 text-[0.88rem] text-[#7a2f12]" role="alert">
			{form.error}
		</p>
	{/if}
	{#if data.warnings.length > 0}
		<ul
			class="mb-4 list-disc rounded-md border border-[#e6d5a8] bg-[#fbf3e0] py-2 pl-8 pr-4 text-[0.85rem] text-[#6b5320]"
			role="status"
		>
			{#each data.warnings as warning (warning)}
				<li>{warning}</li>
			{/each}
		</ul>
	{/if}
	{#if form?.warnings && form.warnings.length > 0}
		<ul class="mb-4 list-disc rounded-md border border-[#e6d5a8] bg-[#fbf3e0] py-2 pl-8 pr-4 text-[0.85rem] text-[#6b5320]">
			{#each form.warnings as warning (warning)}
				<li>{warning}</li>
			{/each}
		</ul>
	{/if}

	<div class="grid items-start gap-3 lg:grid-cols-2">
		<section class={card}>
			<h2 class="mb-4 text-[1.15rem]">Új bejegyzés feltöltése</h2>

			<form method="POST" action="?/upload" enctype="multipart/form-data" class="flex flex-col">
				<label class={label} for="files">Fájlok (.md, .markdown, .txt)</label>
				<input
					id="files"
					name="files"
					type="file"
					accept=".md,.markdown,.txt,text/markdown,text/plain"
					multiple
					required
					class="{field} border-dashed"
				/>
				<p class={hint}>
					Egyszerre több fájlt is kiválaszthatsz. Az azonos nevű magyar és angol fájl egy
					bejegyzéssé áll össze (pl. <code class="rounded bg-paper-soft px-1">why-sveltekit.hu.md</code>
					és <code class="rounded bg-paper-soft px-1">why-sveltekit.en.md</code>).
				</p>

				<label class={label} for="lang">Nyelv (ha a fájlból nem derül ki)</label>
				<select id="lang" name="lang" class={field}>
					<option value="hu">Magyar</option>
					<option value="en">English</option>
				</select>

				<button class="btn mt-5" type="submit">Feltöltés</button>
			</form>

			<details class="mt-6 border-t border-line pt-4 text-[0.88rem]">
				<summary class="cursor-pointer text-ink-soft">Fejléc (frontmatter), nem kötelező</summary>
				<pre
					class="mt-3 overflow-x-auto rounded-md bg-[#23201c] p-4 text-[0.75rem] leading-relaxed text-[#f3eee4]"><code>---
title: Miért SvelteKit?
description: Rövid összefoglaló a listában.
date: 2026-11-30
tags: [sveltekit, markdown]
lang: hu
slug: why-sveltekit
---

# Saját cím

A bejegyzés szövege markdownban.

![Kép a bejegyzésben](/media/fenykep-abc123.jpg)</code></pre>
				<p class={hint}>
					Ha nincs fejléc, a címet az első <code class="rounded bg-paper-soft px-1">#</code> sor adja, a
					dátumot a feltöltés ideje, a slugot pedig a fájlnév. Azonos slug és nyelv esetén a korábbi
					verzió felülíródik.
				</p>
			</details>
		</section>

		<section class={card}>
			<h2 class="mb-3 text-[1.15rem]">Képek a bejegyzésekhez</h2>
			<p class={hint}>
				Tölts fel képet, majd a galériából másold ki a markdown kódot, és illeszd be a bejegyzés
				szövegébe. JPG, PNG, WEBP, GIF vagy AVIF, legfeljebb 8 MB.
			</p>

			<form method="POST" action="?/uploadImage" enctype="multipart/form-data" class="mt-4 flex flex-col">
				<label class={label} for="images">Képfájlok</label>
				<input
					id="images"
					name="images"
					type="file"
					accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
					multiple
					required
					class="{field} border-dashed"
				/>
				<button class="btn mt-4" type="submit">Képek feltöltése</button>
			</form>

			{#if images.length === 0}
				<p class="mt-5 text-[0.85rem] text-muted">Még nincs feltöltött kép.</p>
			{:else}
				<ul class="mt-5 flex flex-col">
					{#each images as image (image.name)}
						<li class="flex flex-wrap items-start gap-3 border-b border-line py-3">
							<img
								src={image.url}
								alt=""
								width="64"
								height="64"
								class="size-16 shrink-0 rounded border border-line object-cover"
							/>
							<div class="min-w-0 flex-1">
								<p class="truncate font-mono text-[0.72rem] text-ink">{image.name}</p>
								<code class="mt-1 block break-all rounded bg-paper-soft px-1.5 py-1 text-[0.7rem] text-ink-soft"
									>![](/media/{image.name})</code
								>
								<p class="mt-1 text-[0.72rem] text-muted">{Math.round(image.size / 1024)} kB</p>
							</div>
							<form method="POST" action="?/deleteImage">
								<input type="hidden" name="name" value={image.name} />
								<button
									type="submit"
									class="rounded border border-line px-2 py-1 font-mono text-[0.66rem] text-muted hover:border-[#e8c3b5] hover:bg-[#fbe9e3] hover:text-[#7a2f12]"
									>✕ törlés</button
								>
							</form>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<section class="mt-3 rounded-lg border border-line bg-surface p-5">
		<h2 class="mb-1 text-[1.15rem]">
			Feltöltött bejegyzések
			<span class="block font-mono text-[0.7rem] uppercase tracking-[0.05em] text-muted"
				>{groups.length} bejegyzés · {totalFiles} fájl</span
			>
		</h2>

		{#if groups.length === 0}
			<p class="mt-4 text-muted">Még nincs feltöltött bejegyzés.</p>
		{:else}
			<ul class="mt-3">
				{#each groups as group (group.slug)}
					{@const langs = Object.values(group.posts)}
					<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line py-3 last:border-b-0">
						<div class="flex min-w-0 flex-col">
							<a class="truncate font-display text-[1.02rem] no-underline hover:text-accent" href="/blog/{group.slug}">
								{langs[0]?.title ?? group.slug}
							</a>
							<span class="font-mono text-[0.68rem] text-muted">{group.slug}</span>
						</div>

						<div class="flex flex-wrap items-center gap-1.5">
							{#each ['hu', 'en'] as code (code)}
								{#if group.posts[code as 'hu' | 'en']}
									<span class="rounded bg-ink px-1.5 py-0.5 font-mono text-[0.64rem] text-paper"
										>{code.toUpperCase()}</span
									>
								{:else}
									<span class="rounded bg-paper-soft px-1.5 py-0.5 font-mono text-[0.64rem] text-muted"
										>nincs</span
									>
								{/if}
							{/each}

							{#each ['hu', 'en'] as code (code)}
								{@const post = group.posts[code as 'hu' | 'en']}
								{#if post}
									<form method="POST" action="?/delete">
										<input type="hidden" name="slug" value={group.slug} />
										<input type="hidden" name="lang" value={code} />
										<button
											type="submit"
											class="rounded border border-line px-2 py-1 font-mono text-[0.66rem] text-muted hover:border-[#e8c3b5] hover:bg-[#fbe9e3] hover:text-[#7a2f12]"
											title="{code.toUpperCase()} változat törlése"
										>
											✕ {code.toUpperCase()}
										</button>
									</form>
								{/if}
							{/each}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
