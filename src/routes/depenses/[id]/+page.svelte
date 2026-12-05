<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import PaymentFields from '#lib/components/PaymentFields.svelte';
	import PurchaseForm from '#lib/components/PurchaseForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { paymentMethods } from '#lib/domain/labels';

	let { data } = $props();
	const purchase = $derived(data.purchase);
	const editable = $derived(data.user?.role !== 'VIEWER' && !purchase.cancelledAt);
</script>

<PageHeader back={['/depenses', 'Dépenses']} title="Dépense {purchase.number}" />

{#if data.fileRejected}
	<p role="alert" class="rounded-md border-2 border-amber-700 bg-amber-50 p-3">
		La dépense est enregistrée, mais un fichier a été refusé. Ajoutez-le de nouveau ci-dessous.
	</p>
{/if}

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
			<Confirm
				action="?/unpay"
				label="Annuler le paiement"
				explanation="La facture repassera « à payer »."
			/>
		{/if}
	{:else if editable}
		<h2>Enregistrer le paiement</h2>
		<Form action="?/pay">
			<PaymentFields />
			<Button>Marquer comme payée</Button>
		</Form>
	{:else}
		<p>À payer.</p>
	{/if}
</Card>

{#if !purchase.cancelledAt && purchase.paymentMethod !== 'CASH'}
	{@const { linked, open, booked } = data.bank}
	<Card
		title="Opération bancaire"
		description="L’associer prouve que la dépense a été payée, à la date de la banque."
	>
		{#if linked}
			<p>
				<a href="/banque/operations/{linked.id}">
					{formatDate(linked.date)} - {linked.label}
				</a>
				- <Money cents={linked.amountCents} />
			</p>
			{#if editable}
				<Confirm
					action="?/unlink"
					label="Dissocier l’opération"
					explanation="Si le paiement venait de cette association, la dépense redevient « à payer »."
				>
					<input type="hidden" name="line" value={linked.id} />
				</Confirm>
			{/if}
		{:else}
			{#if open.length}
				<ul class="divide-line divide-y">
					{#each open as line (line.id)}
						<li class="flex flex-wrap items-center justify-between gap-3 py-2">
							<span>{formatDate(line.date)} - {line.label}</span>
							{#if editable}
								<Form action="?/link">
									<input type="hidden" name="line" value={line.id} />
									<Button
										variant="secondary"
										aria-label="Associer l’opération du {formatDate(line.date)}, {line.label}"
									>
										Associer
									</Button>
								</Form>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-muted">
					Aucune opération à traiter de ce montant sur le compte courant. Pour un paiement groupé,
					partez de l’opération dans <a href="/banque/operations">Banque</a>.
				</p>
			{/if}
			{#each booked as line (line.id)}
				<p class="text-sm">
					<a href="/banque/operations/{line.id}">{formatDate(line.date)} - {line.label}</a> a le même
					montant mais a été classée sans facture : annulez ce classement avant de l’associer.
				</p>
			{/each}
		{/if}
	</Card>
{/if}

<Card title="Justificatifs">
	<Attachments attachments={purchase.attachments} />
</Card>

{#if editable}
	<Card title="Modifier">
		<Form action="?/update">
			{#key purchase.id}
				<PurchaseForm contacts={data.contacts} categories={data.categories} {purchase} />
			{/key}
			<Button>Enregistrer les modifications</Button>
		</Form>
		<Confirm
			action="?/cancel"
			label="Annuler la dépense"
			explanation="La dépense reste visible comme annulée et ses écritures sont contre-passées."
		/>
	</Card>
{/if}
