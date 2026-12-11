<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import BudgetNav from '#lib/components/BudgetNav.svelte';
	import StatementTable from '#lib/components/StatementTable.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { estimates } from '#lib/domain/budget';

	let { data } = $props();

	const typed = (id: number, column: 'budget' | 'next' | 'previous') => {
		const row = data.rows.find((r) => r.id === id);
		if (!row) return null;
		if (column === 'previous') {
			const stored = data.previousActuals.find((a) => a.lineId === id && a.year === data.year - 1);
			return stored?.actualCents ?? null;
		}
		return column === 'budget' ? row.budgetCents : row.nextCents;
	};

	const totals = $derived(data.statement.totals);
	const after = (start: number | null, variation: number) =>
		start === null ? null : start + variation;
	const treasury = $derived({
		start: [
			data.previousStartCents,
			data.previousStartCents,
			data.startCents,
			data.startCents,
			data.startCents,
			null,
			data.current ? data.endCents : null
		],
		end: [
			data.startCents,
			after(data.previousStartCents, totals.cash.previousToDate),
			after(data.startCents, totals.cash.budget),
			after(data.startCents, totals.cash.toDate),
			data.endCents,
			null,
			data.nextEndCents
		]
	});
</script>

<PageHeader
	title="Budget {data.year}"
	description="Atterrissage (prévision au 31/12) au vu des opérations au {formatDate(
		data.asOf
	)}. Recettes positives, dépenses négatives."
>
	{#if canWrite(data.user?.role)}
		<Button href="/budget/postes/nouveau?annee={data.year}" variant="secondary">
			Ajouter un poste
		</Button>
	{/if}
	<Button href="/budget/natures" variant="secondary">Postes par nature</Button>
	<Button href="/budget/investissements" variant="secondary">Plan d’investissement</Button>
</PageHeader>

<BudgetNav years={data.years} year={data.year} estimate={data.estimate} />

{#if data.current && data.endCents !== null}
	<Card title="Comparer les deux estimations">
		<p>
			Trésorerie estimée au 31/12 : <strong><Money cents={data.endCents} /></strong>
			({estimates[data.estimate]}).
		</p>
		<p>
			Avec l’autre méthode : <strong><Money cents={data.alternative.endCents ?? 0} /></strong>
			({estimates[data.alternative.estimate]}).
		</p>
	</Card>
{/if}

{#if !data.rows.length}
	<Card>
		<p>
			Aucun poste de budget. Ajoutez-en un avec le bouton ci-dessus, ou reprenez vos données dans
			Réglages, Reprise de données.
		</p>
	</Card>
{:else}
	<Card
		title="Compte de résultat prévisionnel"
		description="Les montants suivent la banque. Les amortissements viennent de vos comptes et se saisissent."
	>
		<Form action="?/amounts">
			<input type="hidden" name="year" value={data.year} />
			<StatementTable
				year={data.year}
				blocks={data.statement.blocks}
				revenue={data.statement.revenue}
				{typed}
				{treasury}
			/>
			<div class="flex flex-wrap gap-3"><Button>Enregistrer le budget</Button></div>
		</Form>
		<Form action="?/prefill" class="flex flex-col items-start gap-2">
			<input type="hidden" name="year" value={data.year} />
			<Button variant="secondary">Pré-remplir {data.year + 1} avec l’atterrissage</Button>
			<p class="text-muted text-sm">Seuls les montants vides sont remplis.</p>
		</Form>
	</Card>
{/if}
