<script lang="ts">
	import AudienceForm from '#lib/components/AudienceForm.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/communication/audiences', 'Audiences']} title="Modifier l’audience" />
<Card>
	<AudienceForm
		name={data.audience.name}
		criteria={data.audience.criteria}
		choices={data.choices}
		cancel="/communication/audiences"
	/>
</Card>
