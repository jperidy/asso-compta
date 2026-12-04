<script lang="ts">
	import DocumentFields from '#lib/components/organization/DocumentFields.svelte';
	import NumberingFields from '#lib/components/organization/NumberingFields.svelte';
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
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

<Card title="Reprendre la numérotation">
	<Form action="?/numbering">
		<NumberingFields year={data.year} />
		<div><Button variant="secondary">Définir</Button></div>
	</Form>
</Card>
