<script lang="ts">
	import BudgetYear from '#lib/components/BudgetYear.svelte';
	import HundredBars from '#lib/components/HundredBars.svelte';
	import LandingTable from '#lib/components/LandingTable.svelte';
	import LoanOutlook from '#lib/components/LoanOutlook.svelte';
	import Waterfall from '#lib/components/Waterfall.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { button } from '#lib/components/ui/styles';
	import { compare, ebeSteps, resultSteps, resultWord } from '#lib/domain/charts';
	import { formatDate } from '#lib/domain/dates';
	import { ebeRoles, isProductRole } from '#lib/domain/landing';
	import { formatEuros } from '#lib/domain/money';
	import { access } from '#lib/components/access.svelte';

	let { data } = $props();

	const mounted = useMounted();
	const products = $derived(data.rows.filter((row) => isProductRole(row.role)));
	const expenses = $derived(data.rows.filter((row) => !isProductRole(row.role)));
	const values = $derived(
		data.rows.map((row, index) => ({
			id: index + 1,
			role: row.role,
			previous: row.previousCents,
			previousToDate: 0,
			budget: row.budgetCents ?? 0,
			toDate: row.actualCents,
			forecast: row.forecastCents,
			next: 0
		}))
	);
	const sumOf = (column: 'previous' | 'forecast', roles: string[]) =>
		values.reduce((sum, row) => (roles.includes(row.role) ? sum + row[column] : sum), 0);
	const ebe = $derived(sumOf('forecast', ebeRoles));
	const revenue = $derived(sumOf('forecast', ['REVENUE']));
	const gap = $derived(data.budgetCents === null ? null : data.forecastCents - data.budgetCents);
	const word = $derived(data.current ? 'prévu' : 'réalisé');
</script>

<PageHeader
	title="Budget {data.year}"
	description={data.current
		? `D’après la comptabilité : où nous en sommes au ${formatDate(data.asOf)}, et où l’année devrait finir.`
		: 'Année terminée, d’après la comptabilité.'}
>
	{#if mounted.current}
		<button type="button" class="{button} bg-white" onclick={() => window.print()}>Imprimer</button>
	{/if}
	<Button href="/budget/activites?annee={data.year}" variant="secondary">
		Regroupements de ventes
	</Button>
	<Button href="/budget/historique" variant="secondary">Années passées</Button>
</PageHeader>

<BudgetYear years={data.years} year={data.year} />

{#if !data.rows.length}
	<Card>
		<p>
			Rien à montrer pour {data.year} : ni écriture ni budget.
			<a href="/budget/detail?annee={data.year}">Saisir le budget</a>.
		</p>
	</Card>
{:else}
	<div class="grid gap-3 sm:grid-cols-3">
		<div class="border-line shadow-card rounded-2xl border bg-white p-4">
			<p class="text-muted">Résultat prévu au budget</p>
			<p class="text-2xl font-bold">
				{data.budgetCents === null ? 'Pas de budget' : formatEuros(data.budgetCents)}
			</p>
		</div>
		<div class="border-primary shadow-card rounded-2xl border-2 bg-white p-4">
			<p class="text-muted">
				{#if data.current}
					<abbr
						title="Là où l’année devrait finir d’après ce qui est comptabilisé et ce qui reste prévu"
					>
						Atterrissage
					</abbr> au 31/12
				{:else}
					Résultat de l’année
				{/if}
			</p>
			<p class="text-2xl font-bold"><Money cents={data.forecastCents} /></p>
			{#if gap !== null}
				<p class={gap < 0 ? 'text-red-800' : 'text-green-800'}>
					{formatEuros(Math.abs(gap))} de {gap < 0 ? 'moins' : 'plus'} que le budget
				</p>
			{/if}
		</div>
		<div class="border-line shadow-card rounded-2xl border bg-white p-4">
			<p class="text-muted">Comptabilisé à ce jour</p>
			<p class="text-2xl font-bold"><Money cents={data.actualCents} /></p>
			{#if data.current}
				<p class="text-muted text-sm">Sans ce qui reste à venir ni les écritures de fin d’année</p>
			{/if}
		</div>
	</div>

	<Card title="En bref">
		<ul class="flex flex-col gap-2">
			<li>
				<strong>Ventes :</strong> chiffre d’affaires {word} de <Money
					cents={revenue}
				/>{data.previousCents === null
					? ''
					: `, ${compare(revenue, sumOf('previous', ['REVENUE']), data.year - 1)}`}.
			</li>
			<li>
				<strong>Résultat :</strong>
				{resultWord(data.forecastCents)}
				{word} de <Money cents={Math.abs(data.forecastCents)} />, avec un
				<abbr
					title="Excédent brut d’exploitation : ce que l’activité dégage une fois payés salaires, achats et frais"
				>
					EBE
				</abbr>
				de
				<Money cents={ebe} />.
			</li>
		</ul>
	</Card>

	<Card
		title="Pour 100 € gagnés, où va l’argent ?"
		description="D’après la comptabilité : chiffre d’affaires, subventions de fonctionnement et autres produits. Le trait pointillé marque 100 €."
	>
		<HundredBars points={data.series} />
		{#if data.series.filter((point) => point.year < data.year).length < 5}
			<p class="text-muted text-sm print:hidden">
				Il manque des années ? <a href="/budget/historique">Reprendre les comptes d’une année</a>.
			</p>
		{/if}
	</Card>

	{#if data.debt && data.current}
		<Card
			title="Ce que pèsent les emprunts"
			description="D’après les échéanciers. Le remboursement du capital n’est pas une charge : il se paie sur ce qu’il reste."
		>
			<LoanOutlook
				outlook={data.debt}
				incomeCents={sumOf('forecast', ['REVENUE', 'SUBSIDY', 'OTHER_INCOME'])}
				selfFinancingCents={data.forecastCents -
					sumOf('forecast', ['DEPRECIATION', 'GRANT_RELEASE'])}
				framed={false}
			/>
		</Card>
	{/if}

	<p class="text-muted text-sm">
		Dans les graphiques en cascade : en <strong class="text-green-700">vert (+)</strong> ce qui
		augmente le total, en <strong class="text-red-700">rouge (−)</strong> ce qui le diminue.
	</p>

	<Card
		title="Comment se forme le résultat ?"
		description="L’EBE est ce que l’activité dégage une fois payés salaires, achats et frais. Le résultat net compte en plus l’usure du matériel et les intérêts."
	>
		<Waterfall
			caption="Du chiffre d’affaires au résultat net {data.year}"
			steps={resultSteps(values, 'forecast')}
		/>
	</Card>

	{#if data.previousCents !== null}
		<Card
			title="Pourquoi l’EBE change-t-il ?"
			description="De {data.year - 1} à {data.year} : ce que chaque famille ajoute ou retire."
		>
			<Waterfall
				caption="Évolution de l’EBE entre {data.year - 1} et {data.year}"
				steps={ebeSteps(values, data.year)}
			/>
		</Card>
	{/if}

	<Card title="Produits" description="Ventes par activité, puis les autres recettes.">
		<LandingTable
			caption="Produits"
			year={data.year}
			rows={products}
			sign={1}
			sales={{ budgetCents: data.revenueBudget, byActivity: data.revenueByActivity }}
			current={data.current}
			editable={access.write}
		/>
		{#if !data.revenueByActivity && data.revenueBudget !== null}
			<p class="text-muted text-sm">
				Le budget des ventes n’est pas réparti par activité.
				<a href="/budget/activites?annee={data.year}">Le répartir</a>.
			</p>
		{/if}
	</Card>

	<Card title="Charges">
		<LandingTable
			caption="Charges"
			year={data.year}
			rows={expenses}
			sign={-1}
			current={data.current}
			editable={access.write}
		/>
		<p><a href="/budget/detail?annee={data.year}" class="print:hidden">Saisir le budget</a></p>
	</Card>

	<Card title="Comment sont calculés ces chiffres ?">
		<ul class="list-disc pl-5">
			<li><strong>Réalisé :</strong> les écritures comptables de l’année.</li>
			{#if data.current && data.replayed.length}
				<li>
					<strong>Reste prévu :</strong> ce que {data.replayed.toReversed().join(', ')} ont encore comptabilisé
					après la même date, écritures de fin d’année comprises. Les années récentes comptent davantage.
					Touchez un montant pour le corriger.
				</li>
			{:else if data.current}
				<li>
					<strong>Reste prévu :</strong> faute de comptes détaillés des années passées, ce qui
					manque pour atteindre le budget.
					<a href="/budget/historique">Reprendre le fichier des écritures d’une année</a> donne une estimation
					plus juste.
				</li>
			{/if}
			<li>
				<strong>Amortissements et subventions d’équipement reprises :</strong> aucun argent ne bouge.
				Le montant saisi au budget compte pour l’année entière.
			</li>
			<li>
				<strong>Trésorerie :</strong> l’argent réellement sur les comptes se suit sur la page
				<a href="/budget/tresorerie?annee={data.year}">Trésorerie</a>.
			</li>
		</ul>
	</Card>
{/if}
