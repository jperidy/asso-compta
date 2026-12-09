<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
</script>

<PageHeader back={[carry(`/ventes/${data.id}`), data.title]} title="Fichiers joints" />

<Card>
	<Attachments attachments={data.attachments} empty="Aucun fichier." />
</Card>
