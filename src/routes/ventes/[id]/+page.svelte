<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { access } from '#lib/components/access.svelte';
	import Attachments from '#lib/components/Attachments.svelte';
	import PaymentList from '#lib/components/PaymentList.svelte';
	import SaleStatus from '#lib/components/SaleStatus.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, origin } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';
	import { originLabel } from '#lib/domain/navigation';
	import { documentKinds } from '#lib/domain/labels';
	import { toDecimalString } from '#lib/domain/money';
	import { remainingOf } from '#lib/domain/payments';
	import { formatQuantity, lineTotal } from '#lib/domain/sales';

	const linkedKinds: Record<string, string> = {
		INVOICE: 'Facture liée',
		QUOTE: 'Devis lié',
		CREDIT_NOTE: 'Avoir lié',
		ORDER: 'Commande liée'
	};

	let { data } = $props();
	const sale = $derived(data.sale);
	const leftToPay = $derived(remainingOf(sale.totalCents, sale.invoicePayments));
	const write = $derived(access.write);
	const draft = $derived(sale.status === 'DRAFT');
	const quote = $derived(sale.kind === 'QUOTE');
	const external = $derived(sale.externalSystem);
</script>

<PageHeader
	back={origin()
		? [origin()!, originLabel(origin()!)]
		: [`/ventes?type=${sale.kind === 'QUOTE' ? 'devis' : 'factures'}`, 'Liste']}
	title="{documentKinds[sale.kind]} {sale.number ?? sale.externalRef ?? '(brouillon)'}"
>
	{#if !external && write && sale.kind !== 'CREDIT_NOTE'}
		<Form action="?/duplicate" class="contents">
			<Button variant="secondary">Dupliquer</Button>
		</Form>
	{/if}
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
			<td>
				{line.designation}
				{#if line.modified}<Badge tone="info" text="Modifié ici" />{/if}
			</td>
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
			{linkedKinds[child.kind] ?? documentKinds[child.kind]} :
			<a href="/ventes/{child.id}">{child.number ?? child.externalRef ?? 'brouillon'}</a>
		</p>
	{/each}
</Card>

{#if external}
	<Card title="Vente reprise de {external}">
		<p>La facture, ses règlements et ses annulations se gèrent dans cet outil.</p>
		{#if write && (sale.kind === 'INVOICE' || sale.kind === 'CREDIT_NOTE')}
			<div>
				<Button href={carry(`/ventes/${sale.id}/classement`)} variant="secondary">
					Reclasser les lignes
				</Button>
			</div>
		{/if}
	</Card>
{:else if write}
	<Card title="Et maintenant ?">
		{#if draft}
			<p>
				Relisez le document. Une fois validé, il reçoit son numéro définitif et ne peut plus être
				modifié ni supprimé. Tant qu’il n’est pas validé, vous pouvez le supprimer.
			</p>
			<div class="flex flex-wrap items-start gap-3">
				{#if quote}
					<Button
						href={carry(`/ventes/${sale.id}/preparer/produits`)}
						variant={sale.lines.length ? 'secondary' : 'primary'}
					>
						{sale.lines.length ? 'Modifier les produits et le prix' : 'Ajouter des produits'}
					</Button>
				{/if}
				<Button href={carry(`/ventes/${sale.id}/modifier`)} variant="secondary">
					{quote ? 'Modifier le client et la prestation' : 'Modifier'}
				</Button>
				{#if sale.lines.length}
					<Form action="?/issue"><Button>Valider et numéroter</Button></Form>
				{:else}
					<p class="basis-full">Ajoutez au moins une ligne avant de pouvoir valider ce document.</p>
				{/if}
				<Button href={carry(`/ventes/${sale.id}/supprimer`)} variant="danger">
					{quote ? 'Supprimer ce devis' : 'Supprimer le brouillon'}
				</Button>
			</div>
		{:else if quote && (sale.status === 'ISSUED' || sale.status === 'ACCEPTED')}
			<p>Quand le client a répondu, indiquez sa réponse ou créez la facture.</p>
			{#if sale.invoicePayments.length}
				<p>
					Acomptes reçus : <Money
						cents={sale.invoicePayments.reduce((sum, p) => sum + p.amountCents, 0)}
					/>.
				</p>
			{/if}
			<div class={actions}>
				<Form action="?/invoice"><Button>Transformer en facture</Button></Form>
				{#if write}
					<Button href={carry(`/ventes/${sale.id}/acompte`)} variant="secondary">Acomptes</Button>
				{/if}
				{#if sale.status === 'ISSUED'}
					<Form action="?/accept"><Button variant="secondary">Devis accepté</Button></Form>
				{/if}
				<Form action="?/refuse"><Button variant="danger">Devis refusé</Button></Form>
			</div>
		{:else if sale.kind === 'INVOICE' && sale.status === 'ISSUED'}
			{#if sale.invoicePayments.length}
				<p>Réglée en partie : il reste <Money cents={leftToPay} /> à encaisser.</p>
				<PaymentList payments={sale.invoicePayments} />
			{:else}
				<p>Le règlement est arrivé ?</p>
			{/if}
			<div class={actions}>
				<Button href={carry(`/ventes/${sale.id}/reglement`)}>
					{sale.invoicePayments.length ? 'Ajouter un règlement' : 'Enregistrer le règlement'}
				</Button>
				<Button href={carry(`/ventes/${sale.id}/banque`)} variant="secondary">
					Rapprocher avec la banque
				</Button>
			</div>
			{#if !sale.invoicePayments.length}
				<Confirm
					action="?/creditNote"
					label="Annuler par un avoir"
					explanation="Un avoir du même montant sera créé et numéroté."
				/>
			{/if}
		{:else if sale.status === 'PAID' && sale.paymentDate}
			<p>Réglée le {formatDate(sale.paymentDate)}.</p>
			<PaymentList payments={sale.invoicePayments} />
			<div class={actions}>
				<Button href={carry(`/ventes/${sale.id}/reglement`)} variant="secondary">
					Corriger les règlements
				</Button>
				<Button href={carry(`/ventes/${sale.id}/banque`)} variant="secondary">
					Rapprocher avec la banque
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
		<div>
			<Button href={carry(`/ventes/${sale.id}/prix`)} variant="secondary">Contrôler le prix</Button>
		</div>
	</Card>
{/if}

{#if write}
	<Card title="Fichiers joints (devis signé, courrier…)">
		<Attachments attachments={sale.attachments} empty="Aucun fichier." readonly />
		<div>
			<Button href={carry(`/ventes/${sale.id}/fichiers`)} variant="secondary">
				Ajouter un fichier
			</Button>
		</div>
	</Card>
{/if}
