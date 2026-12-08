<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import SaleStatus from '#lib/components/SaleStatus.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { documentKinds } from '#lib/domain/labels';
	import { toDecimalString } from '#lib/domain/money';
	import { formatQuantity, lineTotal } from '#lib/domain/sales';

	let { data } = $props();
	const sale = $derived(data.sale);
	const write = $derived(data.user?.role !== 'VIEWER');
	const draft = $derived(sale.status === 'DRAFT');
	const quote = $derived(sale.kind === 'QUOTE');
	const external = $derived(sale.externalSystem);
</script>

<PageHeader
	back={[`/ventes?type=${sale.kind === 'QUOTE' ? 'devis' : 'factures'}`, 'Liste']}
	title="{documentKinds[sale.kind]} {sale.number ?? sale.externalRef ?? '(brouillon)'}"
>
	{#if !external}
		<Button href="/ventes/{sale.id}/pdf" variant="secondary" download>
			{draft ? 'Aperçu PDF' : 'Télécharger le PDF'}
		</Button>
	{/if}
</PageHeader>

<Card>
	<p><SaleStatus status={sale.status} /></p>
	<p class="text-lg"><strong>{sale.contact.name}</strong> - {sale.subject}</p>
	<p>
		Date : {formatDate(sale.issueDate)}
		{#if !external}
			· {quote ? 'Valable jusqu’au' : 'Échéance'} : {formatDate(sale.dueDate)}
		{/if}
	</p>
	<DataTable
		caption="Lignes du document"
		columns={['Désignation', 'Quantité', 'Prix unitaire', 'Montant']}
		rows={sale.lines}
	>
		{#snippet cells(line)}
			<td>{line.designation}</td>
			<td>{formatQuantity(line.quantityHundredths, line.unit)}</td>
			<td class="text-right"><Money cents={line.unitPriceCents} /></td>
			<td class="text-right"><Money cents={lineTotal(line)} /></td>
		{/snippet}
	</DataTable>
	<p class="text-right text-lg">
		{#if sale.discountBasisPoints}Remise {toDecimalString(sale.discountBasisPoints)} % ·
		{/if}
		<strong>Total <Money cents={sale.totalCents} /></strong>
	</p>
	{#if sale.source}
		<p>
			{external ? 'Commande' : 'Créé à partir de'}
			<a href="/ventes/{sale.source.id}">
				{sale.source.number ?? sale.source.externalRef}
			</a>
		</p>
	{/if}
	{#each sale.derived as child (child.id)}
		<p>
			{documentKinds[child.kind]} lié :
			<a href="/ventes/{child.id}">{child.number ?? child.externalRef ?? 'brouillon'}</a>
		</p>
	{/each}
</Card>

{#if external}
	<Card title="Vente reprise de {external}">
		<p>La facture, ses règlements et ses annulations se gèrent dans cet outil.</p>
	</Card>
{:else if write}
	<Card title="Et maintenant ?">
		{#if draft}
			<p>
				Relisez le document. Une fois validé, il reçoit son numéro définitif et ne peut plus être
				modifié.
			</p>
			<div class="flex flex-wrap items-start gap-3">
				{#if quote}
					<Button href="/ventes/{sale.id}/preparer" variant="secondary">
						Modifier les produits et le prix
					</Button>
				{/if}
				<Button href="/ventes/{sale.id}/modifier" variant="secondary">
					{quote ? 'Modifier le client et la prestation' : 'Modifier'}
				</Button>
				<Form action="?/issue"><Button>Valider et numéroter</Button></Form>
			</div>
		{:else if quote && (sale.status === 'ISSUED' || sale.status === 'ACCEPTED')}
			<p>Quand le client a répondu, indiquez sa réponse ou créez la facture.</p>
			<div class="flex flex-wrap gap-3">
				<Form action="?/invoice"><Button>Transformer en facture</Button></Form>
				{#if sale.status === 'ISSUED'}
					<Form action="?/accept"><Button variant="secondary">Devis accepté</Button></Form>
				{/if}
				<Form action="?/refuse"><Button variant="danger">Devis refusé</Button></Form>
			</div>
		{:else if sale.kind === 'INVOICE' && sale.status === 'ISSUED'}
			<p>Le règlement est arrivé ?</p>
			<div><Button href="/ventes/{sale.id}/reglement">Enregistrer le règlement</Button></div>
			<Confirm
				action="?/creditNote"
				label="Annuler la facture"
				explanation="Un avoir du même montant sera créé et numéroté."
			/>
		{:else if sale.status === 'PAID' && sale.paymentDate}
			<p>Réglée le {formatDate(sale.paymentDate)}.</p>
			<div>
				<Button href="/ventes/{sale.id}/reglement" variant="secondary">
					Corriger le règlement
				</Button>
			</div>
		{:else}
			<p>Aucune action attendue.</p>
		{/if}
	</Card>
{/if}

{#if data.priceControl && write}
	<Card
		title="Contrôle du prix"
		description="Compare le prix demandé à ce que la prestation coûte."
	>
		<div><Button href="/ventes/{sale.id}/prix" variant="secondary">Contrôler le prix</Button></div>
	</Card>
{/if}

{#if write}
	<Card title="Fichiers joints (devis signé, courrier…)">
		<Attachments attachments={sale.attachments} empty="Aucun fichier." readonly />
		<div>
			<Button href="/ventes/{sale.id}/fichiers" variant="secondary">Ajouter un fichier</Button>
		</div>
	</Card>
{/if}
