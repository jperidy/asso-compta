<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const back = $derived(carry('/exports/subventions'));
</script>

<PageHeader back={[back, 'Subventions d’investissement']} title="Ajouter une subvention" />

<Card
	description="Prenez la durée d’amortissement du matériel financé et sa date de mise en service."
>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Subvention"
				name="label"
				placeholder="Ex. Région : renouvellement des voiles"
				required
			/>
			<Field label="Montant (€)" name="amountCents" inputmode="decimal" required />
			<Field label="Début de la reprise" name="startDate" type="date" value={data.today} required />
			<Field
				label="Durée (années)"
				name="years"
				type="number"
				min="1"
				max="50"
				value="5"
				required
			/>
		</div>
		<div class={actions}>
			<Button>Ajouter la subvention</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
