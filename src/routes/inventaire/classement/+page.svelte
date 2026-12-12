<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/inventaire', 'Inventaire']}
	title="Catégories et flottes"
	description="Une catégorie classe le matériel ; une flotte y réunit des objets semblables."
>
	{#if write}
		<Button href="/inventaire/classement/categorie/nouvelle">Nouvelle catégorie</Button>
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
								aria-label="Modifier la flotte {fleet.name}"
							>
								Modifier
							</a>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if write}
			<div class={actions}>
				<Button
					href="/inventaire/classement/flotte/nouvelle?categorie={category.id}"
					variant="secondary"
					aria-label="Nouvelle flotte dans {category.name}"
				>
					Nouvelle flotte
				</Button>
				<Button
					href="/inventaire/classement/categorie/{category.id}"
					variant="secondary"
					aria-label="Renommer la catégorie {category.name}"
				>
					Renommer
				</Button>
			</div>
		{/if}
	</Card>
{:else}
	<Card><p>Aucune catégorie pour le moment.</p></Card>
{/each}
