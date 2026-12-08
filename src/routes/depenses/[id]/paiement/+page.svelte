<script lang="ts">
	import PaymentFields from '#lib/components/PaymentFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { paymentMethods } from '#lib/domain/labels';

	let { data } = $props();
	const purchase = $derived(data.purchase);
	const base = $derived(`/depenses/${purchase.id}`);
</script>

<PageHeader back={[base, `Dépense ${purchase.number}`]} title="Paiement de la dépense" />

<Card>
	<p>
		{purchase.contact?.name ?? purchase.claimantName} - {purchase.label} -
		<Money cents={purchase.amountCents} />
	</p>
	{#if purchase.paymentDate && purchase.paymentMethod}
		<p>Payée le {formatDate(purchase.paymentDate)} ({paymentMethods[purchase.paymentMethod]})</p>
		<Confirm
			action="?/unpay"
			label="Annuler le paiement"
			explanation="La facture repassera « à payer »."
		/>
	{:else}
		<Form action="?/pay">
			<PaymentFields />
			<div class="flex flex-wrap gap-2">
				<Button>Marquer comme payée</Button>
				<Button href={base} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{/if}
</Card>
