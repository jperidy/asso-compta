<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const draft = $derived(data.draft);
</script>

<PageHeader back={['/depenses/brouillons', 'Dépenses à compléter']} title="Refuser la demande" />

<Card
	title={draft.label}
	description="Le motif est conservé : la personne peut corriger puis soumettre de nouveau."
>
	<p>{draft.supplier} <Money cents={draft.amountCents} /></p>
	<Form>
		<Field label="Motif du refus" name="reason" required />
		<div class={actions}>
			<Button>Refuser la demande</Button>
			<Button href="/depenses/brouillons" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
