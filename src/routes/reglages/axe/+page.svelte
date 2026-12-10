<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Axe d’analyse" />

<Card
	title="Un second regard sur les dépenses et les ventes"
	description="En plus de la catégorie, chaque ligne peut être rattachée à une valeur de cet axe : une activité, un projet, un site… Laissez le nom vide pour ne pas utiliser d’axe."
>
	<Form action="?/label">
		{#key data.label}
			<Field
				label="Nom de l’axe"
				name="label"
				value={data.label}
				hint="Ex. Activité, Projet, Site"
			/>
		{/key}
		<div><Button>Enregistrer le nom</Button></div>
	</Form>
</Card>

{#if data.label}
	<Card title="Valeurs de l’axe « {data.label} »">
		{#if data.values.length}
			<ul class="flex flex-col gap-2">
				{#each data.values as value (value.id)}
					<li class="flex flex-wrap items-center gap-3">
						<span class="flex-1">{value.name}</span>
						{#if !value.active}<Badge tone="neutral" text="Désactivée" />{/if}
						<Form action="?/toggle">
							<input type="hidden" name="valueId" value={value.id} />
							<Button variant="secondary" name="active" value={value.active ? 'no' : 'yes'}>
								{value.active ? 'Désactiver' : 'Réactiver'}<span class="sr-only">
									{value.name}
								</span>
							</Button>
						</Form>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-muted">Aucune valeur pour l’instant.</p>
		{/if}
		<Form action="?/add">
			<Field label="Nouvelle valeur" name="name" required />
			<div><Button>Ajouter la valeur</Button></div>
		</Form>
	</Card>
{/if}
