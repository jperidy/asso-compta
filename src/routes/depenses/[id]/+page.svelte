<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { isEnabled } from '#lib/domain/modules';
	import { paymentMethods } from '#lib/domain/labels';

	let { data } = $props();
	const purchase = $derived(data.purchase);
	const write = $derived(data.user?.role !== 'VIEWER');
	const editable = $derived(write && !purchase.cancelledAt);
	const base = $derived(`/depenses/${purchase.id}`);
	const linkedItems = $derived([
		...new Map(
			[
				...data.inventory.lines.flatMap((line) => line.shares.map((share) => share.equipment)),
				...data.inventory.events.map((event) => event.equipment)
			].map((item) => [item.id, item])
		).values()
	]);
	const inInventory = $derived(
		isEnabled('/inventaire', data.disabledModules) &&
			(purchase.category.isAsset || data.inventory.lines.length > 0 || linkedItems.length > 0)
	);
</script>

<PageHeader back={['/depenses', 'Dépenses']} title="Dépense {purchase.number}">
	{#if editable}<Button href="{base}/modifier" variant="secondary">Modifier la dépense</Button>{/if}
</PageHeader>

<Card>
	<p class="text-lg">
		<strong>{purchase.contact?.name ?? `Note de frais ${purchase.claimantName}`}</strong> -
		{purchase.label} - <Money cents={purchase.amountCents} />
	</p>
	<p>Facture du {formatDate(purchase.invoiceDate)} · {purchase.category.label}</p>
	{#if purchase.cancelledAt}
		<p>Cette dépense est annulée. Les écritures correspondantes ont été contre-passées.</p>
	{:else if purchase.paymentDate && purchase.paymentMethod}
		<p>
			Payée le {formatDate(purchase.paymentDate)} ({paymentMethods[purchase.paymentMethod]})
		</p>
		{#if editable}
			<div><Button href="{base}/paiement" variant="secondary">Corriger le paiement</Button></div>
		{/if}
	{:else}
		<p>À payer.</p>
		{#if editable}
			<div><Button href="{base}/paiement">Enregistrer le paiement</Button></div>
		{/if}
	{/if}
</Card>

{#if !purchase.cancelledAt && purchase.paymentMethod !== 'CASH'}
	<Card
		title="Opération bancaire"
		description="L’associer prouve que la dépense a été payée, à la date de la banque."
	>
		{#if data.linked}
			<p>
				<a href="/banque/operations/{data.linked.id}">
					{formatDate(data.linked.date)} - {data.linked.label}
				</a>
				- <Money cents={data.linked.amountCents} />
			</p>
		{:else}
			<p class="text-muted">Aucune opération associée.</p>
		{/if}
		{#if editable}
			<div>
				<Button href="{base}/banque" variant="secondary">
					{data.linked ? 'Dissocier l’opération' : 'Associer une opération'}
				</Button>
			</div>
		{/if}
	</Card>
{/if}

{#if inInventory}
	<Card title="Inventaire">
		{#if linkedItems.length}
			<ul class="list-disc pl-5">
				{#each linkedItems as item (item.id)}
					<li><a href="/inventaire/{item.id}">{item.name}</a></li>
				{/each}
			</ul>
		{:else if data.inventory.lines.length}
			<p>
				Reportée dans les <a href="/inventaire/valeurs">valeurs de l’inventaire</a>, sans fiche.
			</p>
		{:else}
			<p class="text-muted">Cet achat n’est pas encore dans l’inventaire.</p>
		{/if}
		{#if editable}
			<div class="flex flex-wrap gap-2">
				<Button href="/inventaire/nouveau?depense={purchase.id}" variant="secondary">
					Nouvelle fiche
				</Button>
				<Button href="/inventaire/valeurs/nouvelle?depense={purchase.id}" variant="secondary">
					Rattacher à une fiche existante
				</Button>
			</div>
		{/if}
	</Card>
{/if}

<Card title="Justificatifs">
	<Attachments attachments={purchase.attachments} readonly />
	{#if write}
		<div>
			<Button href="{base}/justificatifs" variant="secondary">Ajouter un justificatif</Button>
		</div>
	{/if}
</Card>
