<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader back={['/operations', 'Autres recettes']} title="Annuler une opération" />

<Card>
	<p>{formatDate(data.date)} - {data.label} - <Money cents={data.amountCents} /></p>
	<p>L’écriture est contre-passée : l’opération reste visible, marquée « Annulée ».</p>
	<Form>
		<div class={actions}>
			<Button variant="danger">Confirmer l’annulation</Button>
			<Button href="/operations" variant="secondary">Garder l’opération</Button>
		</div>
	</Form>
</Card>
