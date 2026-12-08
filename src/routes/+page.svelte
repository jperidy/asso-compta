<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { isEnabled } from '#lib/domain/modules';
	import { saleReference } from '#lib/domain/sales';

	let { data } = $props();
	const bankOn = $derived(isEnabled('/banque', data.disabledModules));
	const bankOpen = $derived(bankOn ? data.bankOpen : 0);
	const bankStale = $derived(bankOn ? data.bankStale : null);
	const due = $derived(isEnabled('/inventaire', data.disabledModules) ? data.dueEquipment : []);

	interface Task {
		href: string;
		title: string;
		cents: number;
		due?: string;
		dueLabel?: string;
	}

	const purchases = (list: typeof data.toPay, withDue = false): Task[] =>
		list.map((p) => ({
			href: `/depenses/${p.id}`,
			title: `${p.contact?.name ?? p.claimantName} - ${p.label}`,
			cents: p.amountCents,
			due: withDue ? (p.dueDate ?? undefined) : undefined,
			dueLabel: 'À payer avant le'
		}));
	const sales = (list: typeof data.drafts, dueLabel?: string): Task[] =>
		list.map((s) => ({
			href: `/ventes/${s.id}`,
			title: `${saleReference(s)} - ${s.contact.name} - ${s.subject}`,
			cents: s.totalCents,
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
					href: `/ventes/${s.id}`,
					title: `${saleReference(s)} - ${s.contact.name} - ${s.subject}`,
					cents: s.remainingCents
				}))
		}))
	);

	const groups = $derived(
		[
			{ title: 'Factures à payer', list: '/depenses?a-payer', tasks: purchases(data.toPay, true) },
			{
				title: 'Factures à encaisser',
				list: '/ventes?type=factures',
				tasks: sales(data.toCollect, 'Échéance le')
			},
			...external,
			{
				title: 'Devis en attente',
				list: '/ventes?type=devis',
				tasks: sales(data.quotes, 'Valable jusqu’au')
			},
			{ title: 'Brouillons à terminer', list: '/ventes', tasks: sales(data.drafts) },
			{ title: 'Catégories à vérifier', list: '/depenses', tasks: purchases(data.toReview) },
			{ title: 'Justificatifs manquants', list: '/depenses', tasks: purchases(data.missingFiles) }
		].filter((group) => group.tasks.length)
	);

	const urgency = (due: string) =>
		due < data.today ? 'late' : due <= data.soon ? 'soon' : 'later';
	const total = (tasks: Task[]) => tasks.reduce((sum, task) => sum + task.cents, 0);
</script>

<PageHeader title="Tableau de bord" description="L’essentiel et ce qui reste à faire.">
	<Button href="/depenses/nouvelle">Ajouter une dépense</Button>
	<Button href="/ventes/nouveau?type=devis" variant="secondary">Créer un devis</Button>
	<Button href="/ventes/nouveau?type=factures" variant="secondary">Créer une facture</Button>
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
			<p class="text-muted text-sm">Total : <Money cents={total(group.tasks)} /></p>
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
							<Money cents={task.cents} />
						</span>
					</li>
				{/each}
			</ul>
			{#if group.tasks.length > 8}<p class="text-muted text-sm">
					Et {group.tasks.length - 8} autre(s). <a href={group.list}>Voir la liste complète</a>
				</p>{/if}
		</Card>
	{/each}
</div>
