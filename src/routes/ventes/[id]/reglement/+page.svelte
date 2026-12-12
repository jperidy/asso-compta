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
	const left = $derived(remainingOf(data.totalCents, data.payments));
</script>

<PageHeader
	back={[carry(`/ventes/${data.id}`), `Facture ${data.title}`]}
	title="Règlements de la facture"
/>

<Card>
	<p>{data.client} - <Money cents={data.totalCents} /></p>
	{#if data.payments.length}
		<h2 class="text-lg font-semibold">Déjà réglé</h2>
		<PaymentList payments={data.payments} cancelable />
	{/if}
	{#if left}
		<h2 class="text-lg font-semibold">
			{data.payments.length ? 'Autre règlement' : 'Enregistrer un règlement'}
		</h2>
		<p>
			Reste dû : <Money cents={left} />. Plusieurs règlements sont possibles, par exemple en espèces
			puis par carte.
		</p>
		<Form action="?/pay">
			<PaymentFields leftCents={left} />
			<div class={actions}>
				<Button>Enregistrer le règlement</Button>
				<Button href={carry(`/ventes/${data.id}`)} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{:else}
		<Button href={carry(`/ventes/${data.id}`)} variant="secondary">Retour à la facture</Button>
	{/if}
</Card>
