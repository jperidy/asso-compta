<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { access } from '#lib/components/access.svelte';
	import Attachments from '#lib/components/Attachments.svelte';
	import PaymentList from '#lib/components/PaymentList.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import { lineHref } from '#lib/domain/allocation';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, here, origin } from '#lib/components/origin';
	import { formatEuros } from '#lib/domain/money';
	import { formatDate } from '#lib/domain/dates';
	import { originLabel, withOrigin } from '#lib/domain/navigation';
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
			[...data.inventory.events.map((event) => event.equipment)].map((item) => [item.id, item])
		).values()
	]);
</script>

<PageHeader
	back={origin() ? [origin()!, originLabel(origin()!)] : ['/depenses', 'Dépenses']}
	title="Dépense {purchase.number}"
>
	{#if write}
		<Button href="/depenses/nouvelle?copie={purchase.id}" variant="secondary">Dupliquer</Button>
	{/if}
	{#if editable}
		<Button href={withOrigin(`${base}/ventilation`, here())} variant="secondary">Découper</Button>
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
		description={purchase.paymentDate || purchase.invoicePayments.length
			? 'Le paiement est enregistré, mais la banque ne l’a pas encore confirmé. Rapprocher la dépense d’une opération du relevé le confirme, à la date de la banque.'
			: 'La rapprocher d’une opération du relevé prouve qu’elle a été payée, à la date de la banque.'}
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
			<p class="text-muted">Aucune opération rapprochée.</p>
		{/if}
		{#if editable}
			<div>
				<Button href={carry(`${base}/banque`)} variant="secondary">
					{data.bank.linked.length ? 'Gérer les rapprochements' : 'Rapprocher avec la banque'}
				</Button>
			</div>
		{/if}
	</Card>
{/if}

{#if data.work && isEnabled('/inventaire', data.disabledModules)}
	{@const work = data.work}
	{#if work.lines.length || linkedItems.length}
		<Card
			title="Rattachement au matériel"
			description={work.lines.length
				? `${work.treated} ligne${work.treated > 1 ? 's' : ''} sur ${work.lines.length} rattachée${work.treated > 1 ? 's' : ''} au matériel. Une immobilisation devient une valeur amortie, une charge devient un coût rattaché.`
				: undefined}
		>
			{#if work.lines.length}
				<ul class="divide-line divide-y">
					{#each work.lines as line (line.position)}
						<li class="flex flex-wrap items-start justify-between gap-3 py-3">
							<span class="min-w-0">
								<span class="font-medium">{line.label}</span>
								<span class="text-muted block text-sm">
									{line.category} · <Money cents={line.amountCents} />
								</span>
								{#if line.targets.length}
									<span class="block text-sm">
										{#each line.targets as target, index (target.href)}
											{#if index},
											{/if}<a href={withOrigin(target.href, here())}>{target.name}</a>
										{/each}
									</span>
								{/if}
							</span>
							<span class="flex flex-wrap items-center gap-2">
								{#if line.status === 'done'}
									<Badge tone="good" text="Rattachée" />
								{:else if line.status === 'partial'}
									<Badge
										tone="warning"
										text="Reste {formatEuros(line.amountCents - line.doneCents)}"
									/>
								{:else if line.kind === 'charge'}
									<Badge text="Facultatif" />
								{:else}
									<Badge text="À rattacher" />
								{/if}
								{#if editable && line.status === 'done' && line.editHref}
									<Button href={withOrigin(line.editHref, here())} variant="secondary">
										Modifier
									</Button>
								{/if}
								{#if editable && line.status !== 'done'}
									<Button
										href={withOrigin(lineHref(purchase.id, line), here())}
										variant={line.status === 'todo' && line.kind === 'asset'
											? 'primary'
											: 'secondary'}
									>
										{line.status === 'partial' ? 'Continuer' : 'Rattacher'}
									</Button>
								{/if}
							</span>
						</li>
					{/each}
				</ul>
				{#if work.otherValues.length}
					<p class="text-muted text-sm">
						Aussi rattaché à cette dépense, avec un autre montant :
						{#each work.otherValues as value, index (value.id)}
							{#if index},
							{/if}<a href={carry(`/inventaire/valeurs/${value.id}`)}>
								{value.label} ({formatEuros(value.amountCents)})
							</a>
						{/each}
					</p>
				{/if}
			{/if}
			{#if linkedItems.length}
				<p class="text-muted text-sm">
					Notée au journal de :
					{#each linkedItems as item, index (item.id)}
						{#if index},
						{/if}<a href="/inventaire/{item.id}">{item.name}</a>
					{/each}
				</p>
			{/if}
		</Card>
	{/if}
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
