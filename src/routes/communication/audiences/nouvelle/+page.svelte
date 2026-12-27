<script lang="ts">
	import AudienceForm from '#lib/components/AudienceForm.svelte';
	import { origin } from '#lib/components/origin';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(origin() ?? '/communication/audiences');
</script>

<PageHeader back={[back, origin() ? 'Choisir le public' : 'Audiences']} title="Nouvelle audience" />
<Card>
	<AudienceForm name="" criteria={[]} choices={data.choices} cancel={back} />
</Card>
