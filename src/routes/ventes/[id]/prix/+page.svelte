<script lang="ts">
	import Costing from '#lib/components/Costing.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { totals } from '#lib/domain/sales';

	let { data } = $props();
	const sale = $derived(data.sale);
</script>

<PageHeader back={[`/ventes/${sale.id}`, `Devis ${data.title}`]} title="Contrôle du prix" />

<Card>
	<Form>
		<Costing
			costing={data.costing}
			totals={totals(sale.lines, sale.discountBasisPoints)}
			participants={sale.participants}
			minParticipants={sale.minParticipants}
		/>
		<div><Button>Enregistrer ce calcul</Button></div>
	</Form>
</Card>
