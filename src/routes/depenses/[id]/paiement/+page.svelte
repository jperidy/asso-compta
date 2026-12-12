<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import PaymentFields from '#lib/components/PaymentFields.svelte';
	import PaymentList from '#lib/components/PaymentList.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { remainingOf } from '#lib/domain/payments';

	let { data } = $props();
	const purchase = $derived(data.purchase);
	const base = $derived(carry(`/depenses/${purchase.id}`));
	const left = $derived(remainingOf(purchase.amountCents, purchase.invoicePayments));
</script>

<PageHeader back={[base, `Dépense ${purchase.number}`]} title="Paiements de la dépense" />

<Card>
	<p>
		{purchase.contact?.name ?? purchase.claimantName} - {purchase.label} -
		<Money cents={purchase.amountCents} />
	</p>
	{#if purchase.invoicePayments.length}
		<h2 class="text-lg font-semibold">Déjà payé</h2>
		<PaymentList payments={purchase.invoicePayments} cancelable />
	{/if}
	{#if left}
		<h2 class="text-lg font-semibold">
			{purchase.invoicePayments.length ? 'Autre paiement' : 'Enregistrer un paiement'}
		</h2>
		<p>
			Reste à payer : <Money cents={left} />. Plusieurs paiements sont possibles, par exemple en
			espèces puis par carte.
		</p>
		<Form action="?/pay">
			<PaymentFields leftCents={left} />
			<div class={actions}>
				<Button>Enregistrer le paiement</Button>
				<Button href={base} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{:else}
		<Button href={base} variant="secondary">Retour à la dépense</Button>
	{/if}
</Card>
