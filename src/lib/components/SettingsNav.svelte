<script lang="ts">
	import { page } from '$app/state';
	import { settingsGroups } from '#lib/domain/settings';

	const overview = { href: '/reglages', label: 'Vue d’ensemble' };
	const current = $derived(
		settingsGroups.flatMap((group) => group.pages).find((p) => p.href === page.url.pathname) ??
			overview
	);
</script>

{#snippet link({ href, label }: { href: string; label: string })}
	<a
		{href}
		aria-current={page.url.pathname === href ? 'page' : undefined}
		class="text-muted hover:bg-surface hover:text-ink aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary-dark block rounded-lg px-3 py-2 text-sm font-medium aria-[current=page]:font-semibold"
	>
		{label}
	</a>
{/snippet}

{#snippet menu()}
	{@render link(overview)}
	{#each settingsGroups as group (group.title)}
		<p class="text-muted mt-4 px-3 pb-1 text-xs font-semibold uppercase">{group.title}</p>
		<ul>
			{#each group.pages as entry (entry.href)}
				<li>{@render link(entry)}</li>
			{/each}
		</ul>
	{/each}
{/snippet}

<nav aria-label="Réglages" class="border-line rounded-2xl border bg-white p-2 print:hidden">
	<!-- Small screens: folded, so that the page itself comes first -->
	{#key page.url.pathname}
		<details class="lg:hidden">
			<summary class="cursor-pointer px-3 py-2 font-medium">Réglages : {current.label}</summary>
			{@render menu()}
		</details>
	{/key}
	<div class="hidden lg:block">{@render menu()}</div>
</nav>
