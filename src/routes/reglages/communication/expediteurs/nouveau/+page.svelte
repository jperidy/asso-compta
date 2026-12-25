<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SenderForm from '../SenderForm.svelte';
</script>

<PageHeader
	back={['/reglages/communication', 'Communication']}
	title="Ajouter une adresse d’expédition"
/>
<Card><SenderForm /></Card>
