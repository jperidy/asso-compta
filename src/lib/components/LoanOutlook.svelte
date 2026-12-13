<script lang="ts">
	import YearBars from './YearBars.svelte';
	import Card from './ui/Card.svelte';
	import { formatEuros } from '#lib/domain/money';
	import type { outlook as report } from '#lib/server/services/loans';

	interface Props {
		outlook: NonNullable<Awaited<ReturnType<typeof report>>>;
		/** What the association earns in a year, to say how much of it repays the loans */
		incomeCents?: number;
		/** The money the activity leaves: the result without the entries that move none */
		selfFinancingCents?: number;
		/** Draws its own card, unless the page already holds one */
		framed?: boolean;
	}

	let { outlook, incomeCents = 0, selfFinancingCents = 0, framed = true }: Props = $props();

	const year = $derived(outlook.years[0]!);
	const yearly = $derived(year.capitalCents + year.interestCents);
	const perHundred = (cents: number) => formatEuros(Math.round((cents / incomeCents) * 10_000));
	const years = $derived(
		selfFinancingCents > 0
			? (outlook.owedCents / selfFinancingCents).toLocaleString('fr-FR', {
					maximumFractionDigits: 1
				})
			: null
	);
	const points = $derived(
		outlook.years.map((item) => ({
			year: item.year,
			forecast: item.year > outlook.current,
			partial: false,
			values: [item.capitalCents, item.interestCents]
		}))
	);
	const owed = $derived(
		outlook.years.map((item) => ({
			year: item.year,
			forecast: item.year > outlook.current,
			partial: false,
			values: [item.owedAtEndCents]
		}))
	);
</script>

{#snippet content()}
	<dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
		<div>
			<dt class="text-muted text-sm">Capital restant dû aujourd’hui</dt>
			<dd class="text-xl font-bold">{formatEuros(outlook.owedCents)}</dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Échéances de {year.year}</dt>
			<dd class="text-xl font-bold">{formatEuros(yearly)}</dd>
		</div>
		{#if incomeCents > 0}
			<div>
				<dt class="text-muted text-sm">Sur 100 € gagnés en {year.year}</dt>
				<dd class="text-xl font-bold">{perHundred(yearly)}</dd>
				<dd class="text-muted text-sm">remboursent les emprunts</dd>
			</div>
			<div>
				<dt class="text-muted text-sm">Années pour tout rembourser</dt>
				<dd class="text-xl font-bold">{years ?? 'Impossible'}</dd>
				<dd class="text-muted text-sm">
					{years
						? 'avec ce que l’activité dégage cette année'
						: 'l’activité ne dégage rien cette année'}
				</dd>
			</div>
		{/if}
	</dl>
	{#if outlook.toDrawCents > 0}
		<p class="text-muted text-sm">
			{formatEuros(outlook.toDrawCents)} restent à débloquer : les échéances sont calculées sur les sommes
			déjà reçues.
		</p>
	{/if}
	<div class="grid gap-6 lg:grid-cols-2">
		<YearBars
			title="Échéances par année"
			{points}
			parts={['Capital', 'Intérêts']}
			colours={[
				{ fill: 'fill-primary', swatch: 'bg-primary' },
				{ fill: 'fill-[#eda100]', swatch: 'bg-[#eda100]' }
			]}
		/>
		<YearBars title="Restant dû au 31 décembre" points={owed} />
	</div>
	{#if incomeCents > 0}
		<table class="w-full max-w-md text-sm">
			<caption class="text-left font-semibold">Sur 100 € gagnés, pour les emprunts</caption>
			<tbody>
				{#each outlook.years.filter((item) => item.capitalCents + item.interestCents > 0) as item (item.year)}
					<tr class="border-line border-b">
						<th scope="row" class="text-left font-normal">{item.year}</th>
						<td class="text-right tabular-nums">
							{perHundred(item.capitalCents + item.interestCents)}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="text-muted text-xs">
			Pour les années suivantes, à recettes égales à celles de {year.year}.
		</p>
	{/if}
{/snippet}

{#if framed}
	<Card title="Les cinq prochaines années">{@render content()}</Card>
{:else}
	{@render content()}
{/if}
