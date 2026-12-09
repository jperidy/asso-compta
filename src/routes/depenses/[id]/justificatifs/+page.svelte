<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const purchase = $derived(data.purchase);
</script>

<PageHeader
	back={[carry(`/depenses/${purchase.id}`), `Dépense ${purchase.number}`]}
	title="Justificatifs de la dépense"
/>

{#if data.fileRejected}
	<p role="alert" class="rounded-md border-2 border-amber-700 bg-amber-50 p-3">
		La dépense est enregistrée, mais un fichier a été refusé. Ajoutez-le de nouveau ci-dessous.
	</p>
{/if}

<Card>
	<Attachments attachments={purchase.attachments} />
</Card>
