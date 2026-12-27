<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import ContactHistory from '#lib/components/ContactHistory.svelte';
	import MailingLists from '#lib/components/MailingLists.svelte';
	import { offeredIn } from '#lib/domain/contact-roles';

	let { data } = $props();
	const contact = $derived(data.contact);
	const cards = $derived(
		[
			{
				title: 'Coordonnées',
				facts: [
					[
						'Adresse',
						[contact.address, `${contact.zipCode} ${contact.city}`.trim()]
							.filter(Boolean)
							.join(', ')
					],
					['Adresse e-mail', contact.email],
					['Téléphone', contact.phone]
				].filter(([, value]) => value)
			},
			{
				title: 'Facturation',
				facts: [
					['Proposé dans', offeredIn(contact)],
					['Rôles', data.roles.join(', ')],
					['À l’attention de', contact.attention],
					['SIRET', contact.siret],
					['IBAN', contact.iban],
					['Catégorie de dépense habituelle', data.category]
				].filter(([, value]) => value)
			}
		].filter((card) => card.facts.length)
	);
</script>

<PageHeader back={['/repertoire', 'Contacts']} title={contact.name}>
	{#if access.contribute}
		<Button href="/contacts/{contact.id}/modifier">Modifier la fiche</Button>
	{/if}
</PageHeader>
{#each cards as card (card.title)}
	<Card title={card.title}>
		<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
			{#each card.facts as [term, value] (term)}
				<div>
					<dt class="text-muted text-sm">{term}</dt>
					<dd class="font-medium break-words">{value}</dd>
				</div>
			{/each}
		</dl>
	</Card>
{/each}
{#if contact.notes}
	<Card title="Note"><p class="whitespace-pre-line">{contact.notes}</p></Card>
{/if}
<ContactHistory purchases={data.purchases} sales={data.sales} />
<MailingLists lists={data.lists} />
