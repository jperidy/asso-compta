<script lang="ts">
	import ContactForm from '#lib/components/ContactForm.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/contacts', 'Contacts']} title="Nouveau contact" />
<Card><ContactForm categories={data.categories} /></Card>
