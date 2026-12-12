<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const back = $derived(`/budget/hypotheses/calculs?annee=${data.year}`);
	const variables = $derived(
		data.variables.map((variable): [number, string] => [
			variable.id,
			`${variable.name} (${toDecimalString(variable.valueHundredths)} ${variable.unit})`
		])
	);
</script>

<PageHeader back={[back, 'Postes calculés']} title="Calculer un poste {data.year}" />

<Card
	description="Le montant du poste sera la quantité multipliée par le prix. Le prix se lit en euros."
>
	<Form>
		<input type="hidden" name="year" value={data.year} />
		<div class="grid gap-3 sm:grid-cols-2">
			<Field
				label="Poste du budget"
				name="lineId"
				options={data.lines.map((line): [number, string] => [line.id, line.name])}
				required
			/>
			<Field
				label="Sens du montant"
				name="sign"
				options={[
					['1', 'Recette (entre)'],
					['-1', 'Dépense (sort)']
				]}
				value="1"
			/>
			<Field label="Quantité" name="quantityVariableId" options={variables} required />
			<Field label="Prix (€)" name="priceVariableId" options={variables} required />
		</div>
		<div class={actions}>
			<Button>Enregistrer le calcul</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
