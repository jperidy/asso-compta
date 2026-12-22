<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const write = $derived(access.write);
</script>

<PageHeader
	back={['/inventaire', 'Inventaire']}
	title="Familles et parcs"
	description="Une famille classe le matériel ; un parc y réunit du matériel semblable."
>
	{#if write}
		<Button href="/inventaire/classement/categorie/nouvelle">Nouvelle famille</Button>
	{/if}
</PageHeader>

{#each data.categories as category (category.id)}
	<Card title={category.name} description="{category._count.equipment} fiche(s)">
		{#if category.fleets.length}
			<ul class="divide-line divide-y">
				{#each category.fleets as fleet (fleet.id)}
					<li class="flex flex-wrap items-center justify-between gap-3 py-2">
						<span>
							<a href="/inventaire/groupe/f{fleet.id}">{fleet.name}</a>
							<span class="text-muted text-sm">({fleet._count.equipment} fiche(s))</span>
						</span>
						{#if write}
							<a
								href="/inventaire/classement/flotte/{fleet.id}"
								aria-label="Modifier le parc {fleet.name}"
							>
								Modifier
							</a>
						{/if}
					</li>
				{/each}
			</ul>
		{:else if category.loose.length || category.assemblies.length}
			<ul class="divide-line divide-y">
				{#each category.assemblies as assembly (assembly.id)}
					<li class="py-2">
						<a href="/inventaire/ensembles/{assembly.id}">{assembly.name}</a>
						<span class="text-muted text-sm">(ensemble)</span>
					</li>
				{/each}
				{#each category.loose as item (item.id)}
					<li class="py-2">
						<a href="/inventaire/{item.id}">{item.name}</a>
					</li>
				{/each}
			</ul>
		{/if}
		{#if write}
			<div class={actions}>
				<Button
					href="/inventaire/classement/flotte/nouvelle?categorie={category.id}"
					variant="secondary"
					aria-label="Nouveau parc dans {category.name}"
				>
					Nouveau parc
				</Button>
				<Button
					href="/inventaire/classement/categorie/{category.id}"
					variant="secondary"
					aria-label="Renommer la famille {category.name}"
				>
					Renommer
				</Button>
			</div>
		{/if}
	</Card>
{:else}
	<Card><p>Aucune famille pour le moment.</p></Card>
{/each}
