<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const item = $derived(data.item);
</script>

<PageHeader back={[`/inventaire/${item.id}`, item.name]} title="Documents" />

<Card>
	<Attachments
		attachments={item.documents}
		empty="Aucun document."
		hint="Fiche technique, notice, facture… PDF ou image, 10 Mo au plus"
		removable
	/>
</Card>
