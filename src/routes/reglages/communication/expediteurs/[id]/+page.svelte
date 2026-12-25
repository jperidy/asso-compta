<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SenderForm from '../SenderForm.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/reglages/communication', 'Communication']}
	title="Modifier l’adresse d’expédition"
/>
<Card><SenderForm sender={data.sender} /></Card>
