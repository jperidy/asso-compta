<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { access } from '#lib/components/access.svelte';
	import OperationList from '#lib/components/OperationList.svelte';
	import Attachments from '#lib/components/Attachments.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { classKey, classLabel, equipmentStates, eventKinds } from '#lib/domain/inventory';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();
	const item = $derived(data.item);
	const write = $derived(access.write);
	const base = $derived(`/inventaire/${item.id}`);
	const total = $derived(item.lines.reduce((sum, line) => sum + line.shareCents, 0));
	const net = $derived(item.lines.reduce((sum, line) => sum + line.netCents, 0));
	const history = $derived(item.events.filter((event) => !event.planned));
	const planned = $derived(
		item.state === 'DISPOSED'
			? []
			: [
					...item.events
						.filter((event) => event.planned)
						.map((event) => ({ ...event, eventId: event.id })),
					...(item.dueDate
						? [{ eventId: null, kind: '', label: 'Échéance de la fiche', date: item.dueDate }]
						: [])
				]
					.map((each) => ({
						equipmentId: item.id,
						equipment: item.name,
						group: '',
						eventId: each.eventId,
						kind: each.kind,
						label: each.label,
						date: each.date
					}))
					.sort((a, b) => a.date.localeCompare(b.date))
	);
	const spent = $derived(item.events.reduce((sum, event) => sum + (event.costCents ?? 0), 0));

	const whole = $derived(item.parts.reduce((sum, part) => sum + part.valueCents, total));

	const facts = $derived(
		[
			['Numéro d’identification', item.reference],
			['Famille', item.category?.name ?? ''],
			['Type d’élément', item.kind],
			['Articles dans le lot', item.quantity > 1 ? String(item.quantity) : ''],
			['Numéro de série', item.serialNumber],
			['Emplacement', item.location],
			['Acquis le', item.acquisitionDate && formatDate(item.acquisitionDate)],
			['Échéance de la fiche', item.dueDate && formatDate(item.dueDate)],
			['Valeur d’achat', total ? formatEuros(total) : ''],
			['Valeur avec les éléments', item.parts.length && whole ? formatEuros(whole) : ''],
			['Reste à amortir', total ? formatEuros(net) : ''],
			['Coût noté au journal', spent ? formatEuros(spent) : '']
		].filter(([, value]) => value)
	);
</script>

<PageHeader
	back={item.parent
		? [`/inventaire/${item.parent.id}`, item.parent.name]
		: classKey(item)
			? [`/inventaire/groupe/${classKey(item)}`, classLabel(item)]
			: ['/inventaire', 'Inventaire']}
	title={item.name}
>
	{#if write}
		{#if item.state !== 'DISPOSED'}
			<Button
				href="/inventaire/maintenances/nouvelle?fiche={item.id}&origine={encodeURIComponent(base)}"
			>
				Planifier une maintenance
			</Button>
		{/if}
		<Button href="{base}/journal/nouveau" variant="secondary">Ajouter au journal</Button>
		<Button href="{base}/modifier" variant="secondary">Modifier la fiche</Button>
		<Button href="/inventaire/etiquettes?fiche={item.id}" variant="secondary">Étiquette QR</Button>
	{/if}
</PageHeader>

{#if item.reports.length}
	<Card title="Signalements" description="Problèmes signalés, à traiter.">
		<ul class="divide-line divide-y">
			{#each item.reports as report (report.id)}
				<li class="py-2">
					<p class="whitespace-pre-line">{report.description}</p>
					<p class="text-muted text-sm">
						Le {formatDate(report.createdAt.toISOString().slice(0, 10))}{report.author
							? `, par ${report.author}`
							: ''}
					</p>
				</li>
			{/each}
		</ul>
		<div>
			<Button href="/inventaire/signalements" variant="secondary">Traiter les signalements</Button>
		</div>
	</Card>
{/if}

{#if planned.length}
	<Card title="À faire">
		<OperationList operations={planned} today={data.today} own />
	</Card>
{/if}

<Card>
	<div class="flex flex-col gap-5 sm:flex-row">
		<div class="flex flex-col gap-2 sm:w-72">
			{#if item.photo}
				<img
					src="/pieces/{item.photo.id}"
					alt="Photo : {item.name}"
					class="bg-surface max-h-64 w-full rounded-xl object-contain"
				/>
			{:else}
				<div class="bg-surface text-muted grid h-48 place-items-center rounded-xl">
					<span class="flex flex-col items-center gap-2">
						<Icon name="box" class="size-12" />
						Pas de photo
					</span>
				</div>
			{/if}
			{#if write}
				<Button href="{base}/photo" variant="secondary">
					{item.photo ? 'Changer la photo' : 'Ajouter une photo'}
				</Button>
			{/if}
		</div>
		<div class="flex flex-1 flex-col gap-3">
			<p class="flex flex-wrap gap-2">
				<Badge
					tone={item.state === 'IN_SERVICE' ? 'good' : 'warning'}
					text={equipmentStates[item.state]}
				/>
				{#if item.due && item.state !== 'DISPOSED'}
					<Badge
						tone={item.due === 'late' ? 'bad' : 'warning'}
						text={item.due === 'late' ? 'Échéance dépassée' : 'Échéance proche'}
					/>
				{/if}
			</p>
			{#if item.parent}
				<p>
					Fait partie de <a href="/inventaire/{item.parent.id}">{item.parent.name}</a>
				</p>
			{/if}
			{#if item.fleet}
				<p>
					Parc <a href="/inventaire/groupe/{classKey(item)}">{item.fleet.name}</a>
				</p>
			{/if}
			<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
				{#each facts as [term, value] (term)}
					<div>
						<dt class="text-muted text-sm">{term}</dt>
						<dd class="font-medium break-words">{value}</dd>
					</div>
				{/each}
			</dl>
			{#if item.notes}<p class="whitespace-pre-line">{item.notes}</p>{/if}
			{#if write && !item.parts.length}
				<div class={actions}>
					<Button href="{base}/rattacher" variant="secondary">
						{item.parent ? 'Détacher ou déplacer' : 'Rattacher à un objet'}
					</Button>
					{#if item.quantity > 1}
						<Button href="{base}/separer" variant="secondary">
							Séparer en {item.quantity} fiches
						</Button>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</Card>

{#if !item.parent}
	<Card title="Éléments" description="Ce qui compose cet objet : voiles, gréement, moteur…">
		{#if item.parts.length}
			<ul class="divide-line divide-y">
				{#each item.parts as part (part.id)}
					<li class="flex flex-wrap items-center justify-between gap-3 py-2">
						<span>
							<a href="/inventaire/{part.id}">{part.name}</a>
							<span class="text-muted block text-sm">
								{part.reference}{part.quantity > 1 ? ` · ${part.quantity} articles` : ''}
							</span>
						</span>
						<span class="flex items-center gap-3">
							{#if part.state !== 'IN_SERVICE'}
								<Badge tone="warning" text={equipmentStates[part.state]} />
							{/if}
							{#if part.valueCents}<Money cents={part.valueCents} />{/if}
						</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-muted">Aucun élément rattaché.</p>
		{/if}
		{#if write}
			<div class={actions}>
				<Button href="/inventaire/nouveau?dans={item.id}" variant="secondary">
					Créer un élément
				</Button>
				<Button href="{base}/elements" variant="secondary">Rattacher des fiches existantes</Button>
			</div>
		{/if}
	</Card>
{/if}

<Card title="Journal" description="Réparations, entretiens, contrôles, sortie du parc.">
	{#if history.length}
		<ol class="divide-line divide-y">
			{#each history as event (event.id)}
				<li class="flex flex-wrap items-start justify-between gap-3 py-3">
					<div class="min-w-0">
						<p>
							<strong>{formatDate(event.date)}</strong> · {eventKinds[event.kind]} · {event.label}
						</p>
						{#if event.notes}<p class="whitespace-pre-line">{event.notes}</p>{/if}
						<p class="text-muted text-sm">
							{#if event.transaction}
								<a href="/banque/operations/{event.transaction.id}">
									Banque du {formatDate(event.transaction.date)}
								</a>
							{/if}
							{#if event.costCents}<Money cents={event.costCents} />{/if}
							{#if event.shareGroup && write}
								<a href="{base}/journal/{event.id}/repartition?origine={base}">
									Répartir le coût<span class="sr-only"> : {event.label}</span>
								</a>
							{/if}
							{#if event.purchase}
								<a href="/depenses/{event.purchase.id}">Dépense {event.purchase.number}</a>
							{/if}
						</p>
					</div>
					{#if write}
						<a
							href="{base}/journal/{event.id}"
							aria-label="Modifier : {event.label} du {formatDate(event.date)}"
						>
							Modifier
						</a>
					{/if}
				</li>
			{/each}
		</ol>
	{:else}
		<p class="text-muted">Rien au journal pour le moment.</p>
	{/if}
</Card>

<Card
	title="Valeur d’achat"
	description="Ce que ce matériel a coûté, facture par facture (coque, voiles, moteur…), et son amortissement. Une réparation ou un entretien est une charge : il se note au journal, pas ici."
>
	<DataTable
		caption="Valeurs de la fiche"
		columns={['Libellé', 'Date', 'Part de la fiche', 'Reste à amortir', 'Facture']}
		rows={item.lines}
		empty="Aucune valeur enregistrée."
	>
		{#snippet cells(line)}
			<td>
				{#if write}
					<a href="/inventaire/valeurs/{line.id}?fiche={item.id}">{line.label}</a>
				{:else}{line.label}{/if}
				{#if line.sharedBy > 1}
					<span class="text-muted block text-sm">
						Partagée entre {line.sharedBy} fiches (<Money cents={line.amountCents} /> en tout)
						{#if write}
							·
							<a
								href="/inventaire/valeurs/{line.id}/repartition?origine={`/inventaire/${item.id}`}"
							>
								Répartir<span class="sr-only"> : {line.label}</span>
							</a>
						{/if}
					</span>
				{/if}
			</td>
			<td>{line.date && formatDate(line.date)}</td>
			<td class="text-right"><Money cents={line.shareCents} /></td>
			<td class="text-right"><Money cents={line.netCents} /></td>
			<td>
				{#if line.purchase}
					<a href="/depenses/{line.purchase.id}">{line.purchase.number}</a>
					{#if line.purchase.cancelledAt}<Badge tone="bad" text="Annulée" />{/if}
				{:else if line.transaction}
					<a href="/banque/operations/{line.transaction.id}">
						Banque du {formatDate(line.transaction.date)}
					</a>
				{/if}
			</td>
		{/snippet}
	</DataTable>
	{#if write}
		<div class={actions}>
			<Button href="/inventaire/valeurs/nouvelle?fiche={item.id}" variant="secondary">
				Ajouter un achat
			</Button>
			<Button href="/inventaire/factures?pour=fiche-{item.id}" variant="secondary">
				Partir d’une facture
			</Button>
		</div>
	{/if}
</Card>

<Card title="Documents" description="Fiche technique, notice, facture…">
	<Attachments attachments={item.documents} empty="Aucun document." readonly />
	{#if write}
		<div>
			<Button href="{base}/documents" variant="secondary">Gérer les documents</Button>
		</div>
	{/if}
</Card>
