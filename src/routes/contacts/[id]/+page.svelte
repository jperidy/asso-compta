<script lang="ts">
	import { saleReference } from '#lib/domain/sales';
	import ContactForm from '#lib/components/ContactForm.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader back={['/contacts', 'Contacts']} title={data.contact.name} />
<Card title="Informations">
	{#key data.contact.id}
		<ContactForm categories={data.categories} contact={data.contact} />
	{/key}
</Card>
<Card title="Historique">
	<ul>
		{#each data.contact.purchases as p (p.id)}
			<li>
				<a href="/depenses/{p.id}">{p.number}</a> - {formatDate(p.invoiceDate)} - {p.label} -
				<Money cents={p.amountCents} />
			</li>
		{/each}
		{#each data.contact.sales as s (s.id)}
			<li>
				<a href="/ventes/{s.id}">{saleReference(s)}</a> - {formatDate(s.issueDate)} -
				{s.subject} - <Money cents={s.totalCents} />
			</li>
		{/each}
	</ul>
</Card>
