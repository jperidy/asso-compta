<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { access } from '#lib/components/access.svelte';
	import Attachments from '#lib/components/Attachments.svelte';
	import PaymentList from '#lib/components/PaymentList.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, origin } from '#lib/components/origin';
	import { formatEuros } from '#lib/domain/money';
	import { formatDate } from '#lib/domain/dates';
	import { originLabel } from '#lib/domain/navigation';
	import { isEnabled } from '#lib/domain/modules';
	import { remainingOf } from '#lib/domain/payments';

	let { data } = $props();
	const purchase = $derived(data.purchase);
	const write = $derived(access.write);
	const editable = $derived(write && !purchase.cancelledAt);
	const base = $derived(`/depenses/${purchase.id}`);
	const left = $derived(remainingOf(purchase.amountCents, purchase.invoicePayments));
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

<PageHeader
	back={origin() ? [origin()!, originLabel(origin()!)] : ['/depenses', 'Dépenses']}
	title="Dépense {purchase.number}"
>
	{#if editable}
		<Button href={carry(`${base}/ventilation`)} variant="secondary">Répartir</Button>
		<Button href={carry(`${base}/modifier`)} variant="secondary">Modifier la dépense</Button>
	{/if}
</PageHeader>

<Card>
	<p class="text-lg">
		<strong>{purchase.contact?.name ?? `Note de frais ${purchase.claimantName}`}</strong> -
		{purchase.label} - <Money cents={purchase.amountCents} />
	</p>
	<p>
		Facture du {formatDate(purchase.invoiceDate)}
		{#if purchase.lines.length < 2}· {purchase.category.label}{/if}
	</p>
	{#if purchase.lines.length > 1 || purchase.lines[0]?.axisValue}
		<ul class="list-disc pl-5">
			{#each purchase.lines as line (line.id)}
				<li>
					{line.label || line.category.label} · {line.category.label}
					{#if line.axisValue}· {line.axisValue.name}{/if}
					{#if line.serviceStart}· du {formatDate(line.serviceStart)} au {formatDate(
							line.serviceEnd
						)}{/if}
					- <Money cents={line.amountCents} />
				</li>
			{/each}
		</ul>
	{/if}
	{#if purchase.cancelledAt}
		<p>Cette dépense est annulée. Les écritures correspondantes ont été contre-passées.</p>
	{:else}
		{#if purchase.paymentDate}
			<p>Payée le {formatDate(purchase.paymentDate)}.</p>
		{:else if purchase.invoicePayments.length}
			<p>Payée en partie : il reste <Money cents={left} /> à payer.</p>
		{:else}
			<p>À payer.</p>
		{/if}
		<PaymentList payments={purchase.invoicePayments} />
		{#if editable}
			<div class={actions}>
				<Button
					href={carry(`${base}/paiement`)}
					variant={purchase.paymentDate ? 'secondary' : 'primary'}
				>
					{#if purchase.paymentDate}Corriger les paiements{:else if purchase.invoicePayments.length}Ajouter
						un paiement{:else}Enregistrer le paiement{/if}
				</Button>
				{#if purchase.claimantName && !purchase.paymentDate}
					<Button href={carry(`${base}/abandon`)} variant="secondary">
						Abandonner le remboursement
					</Button>
				{/if}
			</div>
		{/if}
	{/if}
</Card>

{#if !purchase.cancelledAt && (data.bank.left || data.bank.linked.length)}
	<Card
		title="Opération bancaire"
		description="L’associer prouve que la dépense a été payée, à la date de la banque."
	>
		{#if data.bank.linked.length}
			<ul class="list-disc pl-5">
				{#each data.bank.linked as line (line.id)}
					<li>
						<a href="/banque/operations/{line.id}">{formatDate(line.date)} - {line.label}</a>
						- <Money cents={line.amountCents} />
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-muted">Aucune opération associée.</p>
		{/if}
		{#if editable}
			<div>
				<Button href={carry(`${base}/banque`)} variant="secondary">
					{data.bank.linked.length ? 'Gérer les opérations associées' : 'Associer une opération'}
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
			<div class={actions}>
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

{#if data.costs && isEnabled('/inventaire', data.disabledModules) && (data.costs.natures.length || data.costs.allocations.length)}
	<Card title="Affectation au matériel">
		<ul class="divide-line divide-y">
			{#each data.costs.natures as nature (nature.categoryId)}
				<li class="flex flex-wrap items-baseline justify-between gap-2 py-2">
					<span>
						{nature.category} : <Money cents={nature.totalCents} />
						<span class="text-muted block text-xs">
							{nature.remainingCents === 0
								? 'Entièrement affectée'
								: `Reste à affecter : ${formatEuros(nature.remainingCents)}`}
						</span>
					</span>
					{#if editable && nature.remainingCents !== 0}
						<Button
							href={carry(
								`/inventaire/affectations/nouvelle?depense=${purchase.id}&categorie=${nature.categoryId}`
							)}
							variant="secondary"
						>
							Affecter à du matériel
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
		{#if data.costs.allocations.length}
			<ul class="list-disc pl-5">
				{#each data.costs.allocations as row (row.id)}
					<li>
						<a href={carry(`/inventaire/affectations/${row.id}`)}>{row.targetName}</a> :
						<Money cents={row.amountCents} />
					</li>
				{/each}
			</ul>
		{/if}
	</Card>
{/if}

<Card title="Justificatifs">
	<Attachments attachments={purchase.attachments} readonly />
	{#if write}
		<div>
			<Button href={carry(`${base}/justificatifs`)} variant="secondary">
				Ajouter un justificatif
			</Button>
		</div>
	{/if}
</Card>
