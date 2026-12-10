<script lang="ts">
	import { remainingOf } from '#lib/domain/payments';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { isEnabled } from '#lib/domain/modules';
	import { withOrigin } from '#lib/domain/navigation';
	import { levelForPath } from '#lib/domain/permissions';
	import { queueHref } from '#lib/domain/queues';
	import { saleReference } from '#lib/domain/sales';

	let { data } = $props();
	const levelOf = (path: string) =>
		data.user ? levelForPath(data.user.role, data.user.permissions, path) : 'none';
	const seen = (path: string) => levelOf(path.split('?')[0]!) !== 'none';
	const bankOn = $derived(isEnabled('/banque', data.disabledModules) && seen('/banque'));
	const bankOpen = $derived(bankOn ? data.bankOpen : 0);
	const bankStale = $derived(bankOn ? data.bankStale : null);
	const due = $derived(
		isEnabled('/inventaire', data.disabledModules) && seen('/inventaire') ? data.dueEquipment : []
	);

	interface Task {
		href: string;
		title: string;
		cents?: number;
		due?: string;
		dueLabel?: string;
	}

	const purchases = (
		list: Omit<(typeof data.toPay)[number], 'invoicePayments'>[],
		withDue = false
	): Task[] =>
		list.map((p) => ({
			href: withOrigin(`/depenses/${p.id}`, '/'),
			title: `${p.contact?.name ?? p.claimantName} - ${p.label}`,
			cents: remainingOf(
				p.amountCents,
				(p as { invoicePayments?: { amountCents: number }[] }).invoicePayments ?? []
			),
			due: withDue ? (p.dueDate ?? undefined) : undefined,
			dueLabel: 'À payer avant le'
		}));
	const sales = (
		list: Pick<(typeof data.drafts)[number], keyof (typeof data.drafts)[number]>[],
		dueLabel?: string
	): Task[] =>
		list.map((s) => ({
			href: withOrigin(`/ventes/${s.id}`, '/'),
			title: `${saleReference(s)} - ${s.contact.name} - ${s.subject}`,
			cents: remainingOf(
				s.totalCents,
				(s as { invoicePayments?: { amountCents: number }[] }).invoicePayments ?? []
			),
			due: dueLabel ? s.dueDate : undefined,
			dueLabel
		}));

	const external = $derived(
		[...new Set(data.externalOpen.map((s) => s.externalSystem))].map((system) => ({
			title: `Non soldées dans ${system}`,
			list: '/ventes?type=factures&statut=ISSUED',
			tasks: data.externalOpen
				.filter((s) => s.externalSystem === system)
				.map((s): Task => ({
					href: withOrigin(`/ventes/${s.id}`, '/'),
					title: `${saleReference(s)} - ${s.contact.name} - ${s.subject}`,
					cents: s.remainingCents
				}))
		}))
	);

	const groups = $derived(
		[
			{
				title: 'Factures fournisseurs à payer',
				list: '/depenses?a-payer',
				queue: 'depenses-a-payer' as const,
				tasks: purchases(data.toPay, true)
			},
			{
				title: 'Factures clients à encaisser',
				list: '/ventes?type=factures',
				queue: 'factures-a-encaisser' as const,
				tasks: sales(data.toCollect, 'Échéance le')
			},
			...external,
			{
				title: 'Devis en attente',
				list: '/ventes?type=devis',
				tasks: sales(data.quotes, 'Valable jusqu’au')
			},
			{
				title: 'Écarts de caisse à justifier',
				list: '/caisse',
				tasks: data.cashToJustify.map((c): Task => ({
					href: withOrigin(`/caisse/comptage/${c.id}`, '/'),
					title: `Comptage du ${formatDate(c.date)}`,
					cents: c.gapCents
				}))
			},
			{
				title: data.cashLate
					? `Espèces à affecter (dont ${data.cashLate} en retard)`
					: 'Espèces à affecter',
				list: '/caisse/controles',
				queue: 'caisse' as const,
				tasks: data.cashPending.map((m): Task => ({
					href: withOrigin(`/caisse/${m.sourceId}/affecter`, '/'),
					title: m.label,
					cents: Math.abs(m.cents)
				}))
			},
			{
				title: 'Conventions à suivre',
				list: '/conventions',
				tasks: (isEnabled('/conventions', data.disabledModules) ? data.agreementReminders : []).map(
					(r): Task => ({
						href: withOrigin(`/conventions/${r.id}`, '/'),
						title: r.title,
						due: r.date,
						dueLabel: `${r.text} :`
					})
				)
			},
			{
				title: 'Brouillons à terminer',
				list: '/ventes',
				queue: 'brouillons' as const,
				tasks: sales(data.drafts)
			},
			{
				title: 'Catégories à vérifier',
				list: '/depenses',
				queue: 'categories' as const,
				tasks: purchases(data.toReview)
			},
			{
				title: 'Justificatifs manquants',
				list: '/depenses',
				queue: 'justificatifs' as const,
				tasks: purchases(data.missingFiles)
			}
		].filter((group) => group.tasks.length && seen(group.list))
	);

	const urgency = (due: string) =>
		due < data.today ? 'late' : due <= data.soon ? 'soon' : 'later';
	const total = (tasks: Task[]) => tasks.reduce((sum, task) => sum + (task.cents ?? 0), 0);
</script>

<PageHeader title="Tableau de bord" description="L’essentiel et ce qui reste à faire.">
	{#if levelOf('/depenses') === 'write'}
		<Button href="/depenses/nouvelle">Ajouter une dépense</Button>
	{/if}
	{#if levelOf('/ventes') === 'write'}
		<Button href="/ventes/nouveau?type=devis" variant="secondary">Créer un devis</Button>
		<Button href="/ventes/nouveau?type=factures" variant="secondary">
			Créer une facture client
		</Button>
	{/if}
</PageHeader>

<div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
	<StatTile
		label="À payer"
		cents={total(purchases(data.toPay))}
		note="{data.toPay.length} facture(s)"
		icon="receipt"
	/>
	<StatTile
		label="À encaisser"
		cents={total(sales(data.toCollect))}
		note="{data.toCollect.length} facture(s)"
		icon="wallet"
	/>
	<StatTile
		label="Dépenses {data.year}"
		cents={data.spentCents}
		note="Factures reçues"
		icon="chart"
	/>
	<StatTile
		label="Facturé {data.year}"
		cents={data.billedCents}
		note="Factures émises, avoirs déduits"
		icon="invoice"
	/>
</div>

<h2>À faire</h2>

{#if data.integrityErrors}
	<Card title="Contrôle des données">
		<p>
			<Badge tone="bad" text="{data.integrityErrors} anomalie(s)" />
			<a href="/reglages/controles">Voir le détail et prévenir le mainteneur</a>
		</p>
	</Card>
{/if}

{#if bankOpen || bankStale}
	<Card title="Banque">
		{#if bankOpen}
			<p><a href="/banque/operations?etat=a-traiter">{bankOpen} opération(s) à traiter</a></p>
			<div><Button href={queueHref('banque')}>Les traiter à la suite</Button></div>
		{/if}
		{#if bankStale}
			<p>
				<a href="/banque/importer">Importer un relevé</a> : le dernier date du {formatDate(
					bankStale
				)}.
			</p>
		{/if}
	</Card>
{/if}

{#if due.length}
	<Card title="Matériel : échéances ({due.length})">
		<ul class="divide-line divide-y">
			{#each due.slice(0, 8) as item (item.id)}
				<li class="flex flex-wrap items-center justify-between gap-2 py-2.5">
					<a href="/inventaire/{item.id}">{item.name}</a>
					<Badge
						tone={item.dueDate < data.today ? 'bad' : 'warning'}
						text="Échéance le {formatDate(item.dueDate)}"
					/>
				</li>
			{/each}
		</ul>
		{#if due.length > 8}<p class="text-muted text-sm">
				Et {due.length - 8} autre(s). <a href="/inventaire">Voir l’inventaire</a>
			</p>{/if}
	</Card>
{/if}

{#if groups.length === 0 && !bankOpen && !bankStale && !data.integrityErrors && !due.length}
	<Card><p>Tout est à jour. Aucune action en attente.</p></Card>
{/if}

<div class="grid items-start gap-4 xl:grid-cols-2">
	{#each groups as group (group.title)}
		<Card title="{group.title} ({group.tasks.length})">
			{#if group.tasks.some((task) => task.cents !== undefined)}
				<p class="text-muted text-sm">Total : <Money cents={total(group.tasks)} /></p>
			{/if}
			<ul class="divide-line divide-y">
				{#each group.tasks.slice(0, 8) as task (task.href)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-2.5">
						<a href={task.href}>{task.title}</a>
						<span class="flex flex-wrap items-center gap-3">
							{#if task.due}
								<Badge
									tone={urgency(task.due) === 'late'
										? 'bad'
										: urgency(task.due) === 'soon'
											? 'warning'
											: 'neutral'}
									text="{urgency(task.due) === 'late'
										? 'En retard : '
										: ''}{task.dueLabel} {formatDate(task.due)}"
								/>
							{/if}
							{#if task.cents !== undefined}<Money cents={task.cents} />{/if}
						</span>
					</li>
				{/each}
			</ul>
			{#if group.tasks.length > 8}<p class="text-muted text-sm">
					Et {group.tasks.length - 8} autre(s). <a href={group.list}>Voir la liste complète</a>
				</p>{/if}
			{#if 'queue' in group && group.queue && levelOf(group.list.split('?')[0]!) === 'write'}
				<div>
					<Button href={queueHref(group.queue)} variant="secondary">Tout traiter à la suite</Button>
				</div>
			{/if}
		</Card>
	{/each}
</div>
