<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const purchase = $derived(data.purchase);
	const back = $derived(carry(`/depenses/${purchase.id}`));
</script>

<PageHeader back={[back, `Dépense ${purchase.number}`]} title="Abandonner le remboursement" />

<Card
	title="{purchase.claimantName} renonce à être remboursé·e"
	description="La dette envers cette personne est soldée et la somme est enregistrée comme un don à l’association. Le reçu fiscal n’est pas produit par l’application : vérifiez les conditions avec votre cabinet."
>
	<p>Montant abandonné : <Money cents={purchase.amountCents} /></p>
	<Form>
		<Field label="Date de l’abandon" name="paymentDate" type="date" value={data.today} required />
		<div class={actions}>
			<Button>Enregistrer l’abandon de frais</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
