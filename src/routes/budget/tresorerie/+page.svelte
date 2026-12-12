<script lang="ts">
	import BudgetNav from '#lib/components/BudgetNav.svelte';
	import HundredBars from '#lib/components/HundredBars.svelte';
	import FundingChart from '#lib/components/FundingChart.svelte';
	import Waterfall from '#lib/components/Waterfall.svelte';
	import YearCurves from '#lib/components/YearCurves.svelte';
	import YearBars from '#lib/components/YearBars.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { button } from '#lib/components/ui/styles';
	import { cashSteps, compare } from '#lib/domain/charts';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();

	const mounted = useMounted();
	const totals = $derived(data.statement.totals);
	const today = $derived(data.history.at(-1));
	const detail = $derived(`/budget/detail?annee=${data.year}&base=${data.estimate}`);
	const series = (values: (point: (typeof data.series)[number]) => number[]) =>
		data.series.map(({ year, forecast, partial, ...rest }) => ({
			year,
			forecast,
			partial,
			values: values({ year, forecast, partial, ...rest })
		}));
	const lines = $derived(
		data.rows
			.filter((r) => r.role === 'REVENUE' && (r.previousCents || r.forecastCents))
			.map((r) => ({ ...r, delta: r.forecastCents - r.previousCents }))
			.toSorted((a, b) => b.delta - a.delta)
	);
	const cash = $derived(
		data.startCents === null || data.endCents === null
			? null
			: cashSteps(data.values, totals, 'forecast', data.startCents, data.endCents)
	);
	const nextCash = $derived(
		data.endCents === null || data.nextEndCents === null || data.nextMissing
			? null
			: cashSteps(data.values, totals, 'next', data.endCents, data.nextEndCents)
	);
</script>

<PageHeader
	title="Trésorerie {data.year}"
	description={data.current
		? `D’après la banque, au ${formatDate(data.asOf)}.`
		: 'Année terminée, d’après la banque.'}
>
	{#if mounted.current}
		<span class="print:hidden">
			<button type="button" class="{button} bg-white" onclick={() => window.print()}>
				Imprimer
			</button>
		</span>
	{/if}
</PageHeader>

<BudgetNav years={data.years} year={data.year} estimate={data.estimate} />

{#if !today}
	<Card>
		<p>Aucun relevé bancaire. <a href="/banque/importer">Importer un relevé</a>.</p>
	</Card>
{:else}
	<div class="grid gap-3 sm:grid-cols-3">
		<div class="border-line shadow-card rounded-2xl border bg-white p-4">
			<p class="text-muted">
				{data.current ? 'Sur les comptes au ' + formatDate(today.date) : 'Au 1er janvier'}
			</p>
			<p class="text-2xl font-bold">
				{#if data.current}
					<Money cents={today.balanceCents} />
				{:else if data.startCents === null}
					Inconnu
				{:else}
					<Money cents={data.startCents} />
				{/if}
			</p>
		</div>
		<div class="border-line shadow-card rounded-2xl border bg-white p-4">
			<p class="text-muted">
				{data.current ? 'Mouvements attendus d’ici le 31/12' : 'Variation sur l’année'}
			</p>
			<p class="text-2xl font-bold">
				{#if data.endCents === null || (!data.current && data.startCents === null)}
					Inconnu
				{:else}
					<Money cents={data.endCents - (data.current ? today.balanceCents : data.startCents!)} />
				{/if}
			</p>
		</div>
		<div class="border-primary shadow-card rounded-2xl border-2 bg-white p-4">
			<p class="text-muted">{data.current ? 'Solde estimé au 31/12' : 'Au 31 décembre'}</p>
			<p class="text-2xl font-bold">
				{#if data.endCents === null}Inconnu{:else}<Money cents={data.endCents} />{/if}
			</p>
			{#if data.endCents !== null && data.startCents !== null}
				<p class="text-muted text-sm">{compare(data.endCents, data.startCents, data.year - 1)}</p>
			{/if}
		</div>
	</div>

	<Card
		title="Cette année comparée aux précédentes"
		description="Solde de tous les comptes au fil de l’année."
	>
		<YearCurves
			points={data.history}
			chosen={data.curves}
			endCents={data.current ? data.endCents : null}
			keep={{ annee: data.year, base: data.estimate }}
		/>
		{#if data.completeSince && data.history[0]!.date < data.completeSince}
			<p class="text-muted text-sm">
				Avant le {formatDate(data.completeSince)}, tous les comptes n’étaient pas suivis : le total
				est reconstitué à partir des sommes entrées et sorties, sans les intérêts des comptes alors
				inconnus.
			</p>
		{/if}
	</Card>

	<p class="text-muted text-sm">
		Dans les graphiques en cascade : en <strong class="text-green-700">vert (+)</strong> ce qui
		augmente le total, en <strong class="text-red-700">rouge (−)</strong> ce qui le diminue.
	</p>

	<Card
		title="Où va la trésorerie ?"
		description="La CAF est le résultat sans les écritures qui ne sont pas payées."
	>
		{#if cash}
			<h3 class="font-semibold">{data.year}</h3>
			<Waterfall caption="Trésorerie {data.year}" steps={cash} />
		{:else}
			<p>Le solde bancaire au 01/01/{data.year} n’est pas connu.</p>
		{/if}
		{#if nextCash}
			<h3 class="font-semibold">{data.year + 1}, d’après le budget</h3>
			<Waterfall caption="Trésorerie prévue en {data.year + 1}" steps={nextCash} />
		{:else if data.current}
			<p class="text-muted text-sm">
				La trésorerie {data.year + 1} s’affichera quand son budget sera complet{data.nextMissing
					? ` (${data.nextMissing} poste(s) sans montant)`
					: ''}. <a href={detail}>Saisir le budget</a>
			</p>
		{/if}
	</Card>
	<Card
		title="Comment évolue l’activité ?"
		description="Sommes réellement encaissées et payées en banque, année par année."
	>
		<div class="grid gap-6 lg:grid-cols-2">
			<YearBars title="Chiffre d’affaires encaissé" points={series((p) => [p.revenueCents])} />
			<YearBars title="Salaires et charges payés" points={series((p) => [p.staffCents])} />
		</div>
		{#if lines.length > 1}
			<!-- Focusable so that the keyboard can scroll it on a small screen -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div
				class="relative overflow-x-auto"
				role="region"
				aria-label="Chiffre d’affaires par poste"
				tabindex="0"
			>
				<table class="w-full max-w-2xl text-sm sm:text-base">
					<caption class="text-left font-semibold">Chiffre d’affaires par poste</caption>
					<thead>
						<tr class="border-line border-b">
							<th scope="col" class="text-left">Poste</th>
							<th scope="col" class="text-right">{data.year - 1}</th>
							<th scope="col" class="text-right">{data.year}</th>
							<th scope="col" class="text-right">Écart</th>
						</tr>
					</thead>
					<tbody>
						{#each lines as line (line.id)}
							<tr class="border-line border-b">
								<th scope="row" class="text-left font-normal">{line.name}</th>
								<td class="text-right tabular-nums">{formatEuros(line.previousCents)}</td>
								<td class="text-right tabular-nums">{formatEuros(line.forecastCents)}</td>
								<td class="text-right tabular-nums">
									{line.delta > 0 ? '+' : ''}{formatEuros(line.delta)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
		{#if data.ordered.orders > 0}
			<div>
				<table class="w-full max-w-2xl text-sm sm:text-base">
					<caption class="text-left font-semibold">
						Commandé en {data.year} et reste à encaisser
					</caption>
					<tbody>
						<tr class="border-line border-b">
							<th scope="row" class="text-left font-normal">Chiffre d’affaires commandé</th>
							<td class="text-right tabular-nums">{formatEuros(data.ordered.orderedCents)}</td>
						</tr>
						<tr class="border-line border-b">
							<th scope="row" class="text-left font-normal">Facturé</th>
							<td class="text-right tabular-nums">{formatEuros(data.ordered.invoicedCents)}</td>
						</tr>
						<tr class="border-line border-b">
							<th scope="row" class="text-left font-normal">Commandé et déjà encaissé</th>
							<td class="text-right tabular-nums">{formatEuros(data.ordered.receivedCents)}</td>
						</tr>
						<tr class="border-line border-b">
							<th scope="row" class="text-left font-semibold">Reste à encaisser</th>
							<td class="text-right font-semibold tabular-nums">
								{formatEuros(data.ordered.remainingCents)}
							</td>
						</tr>
						<tr class="border-line border-b">
							<th scope="row" class="text-left font-normal">
								Commandé pour un service après le 31 décembre {data.year}
							</th>
							<td class="text-right tabular-nums">{formatEuros(data.ordered.nextYearCents)}</td>
						</tr>
					</tbody>
				</table>
				<p class="text-muted mt-1 text-sm">
					Factures de l’application et commandes reprises d’un outil externe ; les ventes qui n’y
					figurent pas sont absentes. La part pour un service après le 31 décembre se rattache à
					l’exercice suivant (<a href="/exports/regularisations">régularisations de clôture</a>).
				</p>
			</div>
		{/if}
	</Card>

	<Card
		title="Pour 100 € encaissés, où va l’argent ?"
		description="D’après la banque, sur 100 € encaissés de ventes, de subventions et d’autres recettes : ce qui paie les salaires, les achats et les frais, et ce qui reste. Les {Math.min(
			5,
			data.series.length
		)} dernières années, pour voir l’évolution. Le trait pointillé marque 100 €."
	>
		<HundredBars points={data.series.slice(-5)} />
	</Card>

	{#if data.funding.totals.some(Boolean)}
		<Card
			title="Qui nous subventionne ?"
			description="Fonctionnement et investissement, d’après les opérations bancaires."
		>
			<FundingChart data={data.funding} funderIds={data.funderIds} years={data.series} />
			<p class="text-sm print:hidden">
				<a href="/budget/financeurs">Gérer les financeurs</a>
			</p>
		</Card>
	{/if}

	<Card title="Vos comptes">
		<ul class="flex max-w-lg flex-col">
			{#each data.accounts as account (account.id)}
				<li class="border-line flex justify-between gap-3 border-b py-2">
					<span>{account.name}</span>
					<Money cents={account.balanceCents} />
				</li>
			{/each}
		</ul>
		<p>
			<a href="/budget/detail?annee={data.year}&base={data.estimate}">
				Voir le détail par poste d’après la banque
			</a>
		</p>
	</Card>
{/if}
