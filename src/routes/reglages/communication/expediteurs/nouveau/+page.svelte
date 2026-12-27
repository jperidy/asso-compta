<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SenderForm from '../SenderForm.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/reglages/communication', 'Communication']}
	title="Ajouter une adresse d’expédition"
/>
<SenderForm people={data.people} />
