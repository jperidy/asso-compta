<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const variable = $derived(data.variable);
</script>

<PageHeader
	back={[`/budget/hypotheses?annee=${data.year}`, `Hypothèses ${data.year}`]}
	title={variable ? variable.name : `Ajouter une hypothèse ${data.year}`}
/>

<Card>
	<Form action="?/save">
		<input type="hidden" name="year" value={data.year} />
		<div class="grid gap-3 sm:grid-cols-3">
			<Field
				label="Nom"
				name="name"
				placeholder="Ex. Nombre de stagiaires"
				value={variable?.name}
				required
			/>
			<Field
				label="Valeur"
				name="value"
				format="signed"
				value={variable ? toDecimalString(variable.valueHundredths) : ''}
				required
			/>
			<Field label="Unité" name="unit" placeholder="Ex. €, %, stagiaires" value={variable?.unit} />
		</div>
		<Field
			label="Explication"
			name="explanation"
			multiline
			hint="D’où vient ce chiffre ; il sera relu par ceux qui valident le budget"
			value={variable?.explanation}
		/>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/budget/hypotheses?annee={data.year}" variant="secondary">Annuler</Button>
		</div>
	</Form>
	{#if variable}
		<Confirm
			label="Supprimer l’hypothèse"
			explanation="Les versions déjà validées gardent la valeur qu’elle avait."
			action="?/delete"
		>
			<input type="hidden" name="year" value={data.year} />
		</Confirm>
	{/if}
</Card>
