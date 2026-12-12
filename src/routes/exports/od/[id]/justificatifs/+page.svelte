<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	title="Justificatifs de l’écriture"
	back={[`/exports/od/${data.entry.id}`, data.entry.label]}
/>

{#if data.fileRejected}
	<p role="alert" class="rounded-md border-2 border-amber-700 bg-amber-50 p-3">
		L’écriture est comptabilisée, mais un fichier a été refusé. Ajoutez-le de nouveau ci-dessous.
	</p>
{/if}

<Card>
	<Attachments attachments={data.entry.attachments} />
</Card>
