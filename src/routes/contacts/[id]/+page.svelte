<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { contactKinds } from '#lib/domain/labels';
	import { saleReference } from '#lib/domain/sales';

	let { data } = $props();
	const contact = $derived(data.contact);
	const facts = $derived(
		[
			['Type', contactKinds[contact.kind]],
			['Rôles', data.roles.join(', ')],
			['À l’attention de', contact.attention],
			[
				'Adresse',
				[contact.address, `${contact.zipCode} ${contact.city}`.trim()].filter(Boolean).join(', ')
			],
			['Adresse e-mail', contact.email],
			['Téléphone', contact.phone],
			['SIRET', contact.siret],
			['IBAN', contact.iban],
			[
				'Catégorie de dépense habituelle',
				data.categories.find((c) => c.id === contact.defaultCategoryId)?.label
			]
		].filter(([, value]) => value)
	);
</script>

<PageHeader back={['/contacts', 'Contacts']} title={contact.name}>
	{#if access.write}
		<Button href="/contacts/{contact.id}/modifier">Modifier la fiche</Button>
	{/if}
</PageHeader>
<Card title="Informations">
	<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
		{#each facts as [term, value] (term)}
			<div>
				<dt class="text-muted text-sm">{term}</dt>
				<dd class="font-medium break-words">{value}</dd>
			</div>
		{/each}
	</dl>
	{#if contact.notes}<p class="whitespace-pre-line">{contact.notes}</p>{/if}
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
