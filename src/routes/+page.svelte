<script lang="ts">
	import { remainingOf } from '#lib/domain/payments';
	import OperationList from '#lib/components/OperationList.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import Icon, { type IconName } from '#lib/components/ui/Icon.svelte';
	import { appsOf, countersByApp, shortcutsFor } from '#lib/domain/platform';
	import { formatDate } from '#lib/domain/dates';
	import { isEnabled } from '#lib/domain/modules';
	import { withOrigin } from '#lib/domain/navigation';
	import { levelForPath } from '#lib/domain/permissions';
	import { queueHref } from '#lib/domain/queues';
	import { saleReference } from '#lib/domain/sales';

	let { data } = $props();
	const context = $derived({
		disabledModules: data.disabledModules,
		hasArchives: data.hasArchives,
		worktime: data.worktime,
		ownTime: data.ownTime
	});
	const apps = $derived(appsOf(data.user, context));
	const waiting = $derived(countersByApp(data.counters));
	const quick = $derived(shortcutsFor(data.user, context).slice(0, 4));
	const levelOf = (path: string) => (data.user ? levelForPath(data.user.access, path) : 'none');
	const seen = (path: string) => levelOf(path.split('?')[0]!) !== 'none';
	const bankOn = $derived(isEnabled('/banque', data.disabledModules) && seen('/banque'));
	const bankOpen = $derived(bankOn ? data.bankOpen : 0);
	const bankStale = $derived(bankOn ? data.bankStale : null);
	const due = $derived(
		isEnabled('/inventaire', data.disabledModules) && seen('/inventaire') ? data.operations : []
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
			title: `Commandes ${system} à encaisser`,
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
					? `Espèces à rattacher (dont ${data.cashLate} en retard)`
					: 'Espèces à rattacher',
				list: '/caisse/controles',
				queue: 'caisse' as const,
				tasks: data.cashPending.map((m): Task => ({
					href: withOrigin(`/caisse/${m.sourceId}/rattacher`, '/'),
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

<PageHeader
	title="Accueil"
	description="Bonjour {data.user?.name.split(' ')[0] ??
		''}. Choisissez une application ou reprenez ce qui reste à faire."
/>

{#if quick.length}
	<div class="flex flex-wrap gap-3">
		{#each quick as shortcut, index (shortcut.href)}
			<Button href={shortcut.href} variant={index === 0 ? 'primary' : 'secondary'}>
				{shortcut.label}
			</Button>
		{/each}
	</div>
{/if}

{#if seen('/depenses') || seen('/ventes')}
	<div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
		{#if seen('/depenses')}
			<StatTile
				label="À payer"
				cents={total(purchases(data.toPay))}
				note="{data.toPay.length} facture(s)"
				icon="receipt"
				href="/depenses?a-payer=on"
			/>
		{/if}
		{#if seen('/ventes')}
			<StatTile
				label="À encaisser"
				cents={total(sales(data.toCollect))}
				note="{data.toCollect.length} facture(s)"
				icon="wallet"
				href="/ventes?type=factures&statut=ISSUED"
			/>
		{/if}
		{#if seen('/depenses')}
			<StatTile
				label="Dépenses {data.year}"
				cents={data.spentCents}
				note="Factures reçues"
				icon="chart"
				href="/depenses"
			/>
		{/if}
		{#if seen('/ventes')}
			<StatTile
				label="Facturé {data.year}"
				cents={data.billedCents}
				note="Factures émises, avoirs déduits"
				icon="invoice"
				href="/ventes/chiffre-affaires"
			/>
		{/if}
	</div>
{/if}

<section aria-labelledby="applications" class="flex flex-col gap-3">
	<h2 id="applications">Vos applications</h2>
	<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
		{#each apps as app (app.id)}
			<li class="contents">
				<a
					href={app.home}
					class="border-line hover:border-primary relative flex flex-col gap-2 rounded-2xl border bg-white p-4 no-underline shadow-card transition"
				>
					<span
						class="bg-primary-soft text-primary-dark grid size-11 place-items-center rounded-xl"
					>
						<Icon name={app.icon as IconName} class="size-6" />
					</span>
					<strong class="text-ink text-lg">{app.label}</strong>
					<span class="text-muted text-sm">{app.description}</span>
					{#if waiting[app.id]}
						<span
							class="bg-primary absolute top-4 right-4 rounded-full px-2 py-0.5 text-xs font-semibold text-white tabular-nums"
						>
							{waiting[app.id]}<span class="sr-only"> à traiter</span>
						</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
</section>

<h2>À faire pour vous</h2>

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

{#if data.myActions || data.teamActions}
	<Card title="Équipe">
		{#if data.myActions}
			<p>
				<a href="/actions">Mes actions en retard ou à relancer : {data.myActions}</a>
			</p>
		{/if}
		{#if data.teamActions}
			<p>
				<a href="/actions/pilotage">
					Actions de l’équipe en retard ou sans responsable : {data.teamActions}
				</a>
			</p>
		{/if}
	</Card>
{/if}

{#if due.length}
	<Card title="Matériel : à faire dans les 30 jours">
		<OperationList operations={due} today={data.today} limit={8} />
		<p><a href="/inventaire/maintenances">Voir tout le planning</a></p>
	</Card>
{/if}

{#if groups.length === 0 && !bankOpen && !bankStale && !data.integrityErrors && !due.length && !data.myActions && !data.teamActions}
	<Card><p>Tout est à jour. Aucune action en attente.</p></Card>
{/if}

<div class="grid items-start gap-4 xl:grid-cols-2">
	{#each groups as group (group.title)}
		<Card title="{group.title} ({group.tasks.length})">
			{#if group.tasks.some((task) => task.cents !== undefined) && total(group.tasks) !== 0}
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
