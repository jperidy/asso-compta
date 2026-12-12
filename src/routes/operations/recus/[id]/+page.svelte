<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const gift = $derived(data.gift);
	const back = $derived(carry('/operations/recus'));
</script>

<PageHeader back={[back, 'Dons et reçus']} title="Reçu fiscal" />

<Card
	title={gift.label}
	description="Le reçu est établi au modèle officiel, hors de l’application."
>
	<p>Don de <Money cents={gift.amountCents} /></p>
	<Form upload>
		<Field label="Numéro du reçu" name="number" value={gift.receipt?.number} required />
		<Field
			label="Date d’émission"
			name="issuedOn"
			type="date"
			value={gift.receipt?.issuedOn ?? data.today}
			required
		/>
		<FileDrop
			label="Fichier du reçu"
			name="files"
			accept="application/pdf,image/jpeg,image/png,image/webp"
			hint="PDF ou image, 10 Mo au plus"
		/>
		<div class={actions}>
			<Button>Enregistrer le reçu</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
