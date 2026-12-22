<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();

	const options = $derived<[string | number, string][]>([
		['', 'Aucun poste'],
		...data.lines.map((l): [number, string] => [l.id, l.name])
	]);
	const names = $derived(new Map(data.lines.map((l) => [l.id, l.name])));
	const suggested = $derived(data.natures.filter((n) => !n.budgetLineId && n.suggestedId).length);
</script>

<PageHeader
	back={['/budget', 'Budget']}
	title="Poste de budget de chaque catégorie"
	description="Une opération classée ou rapprochée prend le poste de sa catégorie. Une règle ou un choix à la main l’emporte."
/>

{#if suggested}
	<Card>
		<Form action="?/suggest">
			<div>
				<Button variant="secondary">
					Remplir les {suggested} catégorie(s) vide(s) d’après vos opérations
				</Button>
			</div>
		</Form>
	</Card>
{/if}

<Card>
	<Form action="?/save">
		<div class="grid gap-x-4 gap-y-3 sm:grid-cols-2">
			{#each data.natures as nature (nature.code)}
				<Field
					label="{nature.label} ({nature.code})"
					name="nature-{nature.code}"
					value={nature.budgetLineId ?? ''}
					{options}
					hint={nature.suggestedId && nature.suggestedId !== nature.budgetLineId
						? `Vos opérations suggèrent : ${names.get(nature.suggestedId)}`
						: undefined}
				/>
			{/each}
		</div>
		<div><Button>Enregistrer les correspondances</Button></div>
	</Form>
</Card>
