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

<PageHeader back={[carry(`/ventes/${data.id}`), `Devis ${data.title}`]} title="Acomptes du devis" />

<Card
	description="Un acompte est de l’argent reçu avant la facture. Il est repris sur la facture quand vous la créez à partir de ce devis."
>
	<p>{data.client} - <Money cents={data.totalCents} /></p>
	{#if data.payments.length}
		<h2 class="text-lg font-semibold">Déjà reçu</h2>
		<PaymentList payments={data.payments} cancelable />
	{/if}
	{#if left}
		<h2 class="text-lg font-semibold">Enregistrer un acompte</h2>
		<Form action="?/pay">
			<PaymentFields leftCents={left} />
			<div class={actions}>
				<Button>Enregistrer l’acompte</Button>
				<Button href={carry(`/ventes/${data.id}`)} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{:else}
		<Button href={carry(`/ventes/${data.id}`)} variant="secondary">Retour au devis</Button>
	{/if}
</Card>
