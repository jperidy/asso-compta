<script lang="ts">
	import ContactForm from '#lib/components/ContactForm.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={[`/contacts/${data.contact.id}`, data.contact.name]}
	title="Modifier le contact"
/>
<Card>
	{#key data.contact.id}
		<ContactForm
			categories={data.categories}
			contact={data.contact}
			cancel="/contacts/{data.contact.id}"
		/>
	{/key}
</Card>
