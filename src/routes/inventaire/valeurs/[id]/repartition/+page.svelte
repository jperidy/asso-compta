<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const line = $derived(data.line);
	const back = $derived(origin() ?? `/inventaire/valeurs/${line.id}`);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : line.label]}
	title="Répartir la valeur"
	description="{line.label} : ce que chaque fiche prend de la valeur."
/>

<Card>
	<p>
		Valeur à répartir : <strong><Money cents={line.amountCents} /></strong>. Les montants doivent
		faire ce total ; l’amortissement suit la même répartition.
	</p>
	<Form>
		{#key line.id}
			<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
				{#each data.parts as part (part.equipmentId)}
					<Field
						label="{part.name} ({part.reference}) (€)"
						name="part-{part.equipmentId}"
						format="decimal"
						value={toDecimalString(part.cents)}
						required
					/>
				{/each}
			</div>
		{/key}
		<div class={actions}>
			<Button>Enregistrer la répartition</Button>
			<Button name="equal" value="1" variant="secondary">Parts égales</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
