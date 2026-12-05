<script lang="ts">
	import DocumentFields from '#lib/components/organization/DocumentFields.svelte';
	import NumberingFields from '#lib/components/organization/NumberingFields.svelte';
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Devis et factures" />
<SettingsNav />

<Card title="Mentions et délais">
	<Form action="?/documents">
		<DocumentFields organization={data.organization} />
		<div><Button>Enregistrer</Button></div>
	</Form>
</Card>

<Card
	title="Justificatifs des dépenses"
	description="Laissez vide pour les réclamer sur toutes les dépenses."
>
	<Form action="?/receipts" class="flex flex-wrap items-end gap-3">
		<Field
			label="Les réclamer à partir du"
			name="receiptsFrom"
			type="date"
			value={data.organization.receiptsFrom}
		/>
		<div class="pb-1.5"><Button variant="secondary">Enregistrer la date</Button></div>
	</Form>
</Card>

<Card title="Reprendre la numérotation">
	<Form action="?/numbering">
		<NumberingFields year={data.year} />
		<div><Button variant="secondary">Définir</Button></div>
	</Form>
</Card>
