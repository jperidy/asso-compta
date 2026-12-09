<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const agreement = $derived(data.agreement);
</script>

<PageHeader
	back={[carry(`/conventions/${agreement.id}`), agreement.title]}
	title="Documents de la convention"
/>

<Card description="La convention signée, ses avenants, les courriers du financeur.">
	<Attachments
		attachments={agreement.attachments}
		removable
		empty="Aucun document."
		hint="PDF ou photo (une page scannée avec le téléphone convient), 10 Mo au plus"
	/>
</Card>
