<script lang="ts">
	import PaymentFields from '#lib/components/PaymentFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader
	back={[`/ventes/${data.id}`, `Facture ${data.title}`]}
	title="Règlement de la facture"
/>

<Card>
	<p>{data.client} - <Money cents={data.totalCents} /></p>
	{#if data.paymentDate}
		<p>Réglée le {formatDate(data.paymentDate)}.</p>
		<Confirm
			action="?/unpay"
			label="Annuler le règlement"
			explanation="La facture repassera « à encaisser »."
		/>
	{:else}
		<Form action="?/pay">
			<PaymentFields />
			<div class="flex flex-wrap gap-2">
				<Button>Enregistrer le règlement</Button>
				<Button href="/ventes/{data.id}" variant="secondary">Annuler</Button>
			</div>
		</Form>
	{/if}
</Card>
