<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { receiptModes, receiptNatures } from '#lib/domain/donations';

	let { data } = $props();
	const gift = $derived(data.gift);
	const back = $derived(carry('/operations/recus'));
	const receipt = $derived(gift.receipt);
	const options = (labels: Record<string, string>): [string, string][] => Object.entries(labels);
</script>

<PageHeader
	back={[back, 'Dons et reçus']}
	title="Générer le reçu fiscal"
	description="Le reçu reprend le modèle officiel pour les particuliers (Cerfa 11580). Il est numéroté par l’application et reste modifiable tant que vous ne l’avez pas remis."
/>

<Card title={gift.label}>
	<p>Don de <Money cents={gift.amountCents} /></p>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Nom et prénoms du donateur"
				name="donorName"
				value={receipt?.donorName}
				required
			/>
			<Field label="Adresse" name="donorAddress" value={receipt?.donorAddress} />
			<Field label="Code postal" name="donorZipCode" value={receipt?.donorZipCode} />
			<Field label="Commune" name="donorCity" value={receipt?.donorCity} />
			<Field
				label="Nature du don"
				name="nature"
				options={options(receiptNatures)}
				value={receipt?.nature || 'CASH_GIFT'}
			/>
			<Field
				label="Mode de versement (don en numéraire)"
				name="paymentMode"
				options={options(receiptModes)}
				value={receipt?.paymentMode || 'TRANSFER'}
			/>
			<Field
				label="Date d’émission"
				name="issuedOn"
				type="date"
				value={receipt?.issuedOn ?? data.today}
				required
			/>
		</div>
		<div class={actions}>
			<Button>Générer le reçu</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
