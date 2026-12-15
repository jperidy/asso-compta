<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	title="Recherche"
	description={data.q
		? `Résultats pour « ${data.q} », dans les applications que vous pouvez ouvrir.`
		: 'Tapez au moins deux lettres dans la barre du haut.'}
/>

<form action="/recherche" role="search" class="flex flex-col gap-2 sm:flex-row sm:items-end">
	<label class="flex flex-1 flex-col gap-1">
		<span class="font-medium">Chercher partout</span>
		<input
			type="search"
			name="q"
			value={data.q}
			autocomplete="off"
			class="border-line h-11 w-full rounded-lg border px-3"
		/>
	</label>
	<Button>Rechercher</Button>
</form>

{#each data.groups as group (group.title)}
	<Card title={group.title}>
		<ul class="divide-line divide-y">
			{#each group.items as item (item.href)}
				<li class="flex flex-wrap items-baseline justify-between gap-2 py-2">
					<a href={item.href}>{item.label}</a>
					<span class="text-muted text-sm">{item.note}</span>
				</li>
			{/each}
		</ul>
	</Card>
{:else}
	{#if data.q.length >= 2}
		<Card><p>Aucun résultat.</p></Card>
	{/if}
{/each}
