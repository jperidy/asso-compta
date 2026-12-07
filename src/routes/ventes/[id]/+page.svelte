<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import Costing from '#lib/components/Costing.svelte';
	import PaymentFields from '#lib/components/PaymentFields.svelte';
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
	import { formatQuantity, lineTotal, totals } from '#lib/domain/sales';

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
				<Confirm
					action="?/delete"
					label="Supprimer le brouillon"
					explanation="Action définitive."
				/>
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
			<h3 class="font-semibold">Le règlement est arrivé ?</h3>
			<Form action="?/pay">
				<PaymentFields />
				<Button>Enregistrer le règlement</Button>
			</Form>
			<Confirm
				action="?/creditNote"
				label="Annuler la facture"
				explanation="Un avoir du même montant sera créé et numéroté."
			/>
		{:else if sale.status === 'PAID' && sale.paymentDate}
			<p>Réglée le {formatDate(sale.paymentDate)}.</p>
			<Confirm
				action="?/unpay"
				label="Annuler le règlement"
				explanation="La facture repassera « à encaisser »."
			/>
		{:else}
			<p>Aucune action attendue.</p>
		{/if}
	</Card>
{/if}

{#if data.costing && write}
	<Card title="Contrôle du prix">
		<Form action="?/costing">
			<Costing
				costing={data.costing}
				totals={totals(sale.lines, sale.discountBasisPoints)}
				participants={sale.participants}
				minParticipants={sale.minParticipants}
			/>
			<div><Button variant="secondary">Enregistrer ce calcul</Button></div>
		</Form>
	</Card>
{/if}

{#if write}
	<Card title="Fichiers joints (devis signé, courrier…)">
		<Attachments attachments={sale.attachments} />
	</Card>
{/if}
