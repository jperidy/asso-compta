<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(backLink([`/actions/fiche/${data.id}`, data.title]));
</script>

<PageHeader
	{back}
	title="Documents de départ"
	description="Une trame ou un exemple, à télécharger puis à compléter de son côté."
/>

<Card>
	<Attachments
		attachments={data.documents}
		empty="Aucun document."
		hint="PDF, image, Word, Excel, PowerPoint ou LibreOffice, 10 Mo au plus"
		accept="application/pdf,image/jpeg,image/png,image/webp,.docx,.xlsx,.pptx,.odt,.ods,.odp"
		removable
	/>
</Card>
