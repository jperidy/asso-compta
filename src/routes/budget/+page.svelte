<script lang="ts">
	import StatementTable from '#lib/components/StatementTable.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { estimates, forecastMethods } from '#lib/domain/budget';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';
	import { roles } from '#lib/domain/statement';

	let { data } = $props();

	const editing = $derived(data.rows.find((r) => r.id === data.editing));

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

	const releaseMissing = $derived(
		data.rows.some((r) => r.role === 'GRANT_RELEASE' && r.previousCents && !r.forecastCents)
	);

	const versus = (cents: number) => `${formatEuros(cents)} en ${data.year - 1}`;
	const indicators = $derived([
		{
			label: 'Chiffre d’affaires',
			cents: data.statement.revenue.forecast,
			note: versus(data.statement.revenue.previous),
			icon: 'invoice' as const
		},
		{
			label: 'EBE',
			cents: totals.ebe.forecast,
			note: versus(totals.ebe.previous),
			icon: 'chart' as const
		},
		{
			label: 'CAF',
			cents: totals.selfFinancing.forecast,
			note: versus(totals.selfFinancing.previous),
			icon: 'chart' as const
		},
		{
			label: 'Résultat net',
			cents: totals.net.forecast,
			note: versus(totals.net.previous),
			icon: 'chart' as const
		},
		{
			label: 'Trésorerie au 31/12',
			cents: data.endCents ?? 0,
			note: data.startCents === null ? '' : versus(data.startCents),
			icon: 'bank' as const
		}
	]);
</script>

<PageHeader
	title="Budget {data.year}"
	description="Atterrissage (prévision au 31/12) au vu des opérations au {formatDate(
		data.asOf
	)}. Recettes positives, dépenses négatives."
>
	<Button href="/budget/natures" variant="secondary">Postes par nature</Button>
	<Button href="/budget/investissements" variant="secondary">Plan d’investissement</Button>
</PageHeader>

<FilterForm submit="Afficher">
	<label class="flex flex-col gap-1">
		<span class="font-medium">Année</span>
		<select name="annee" class={fullControl}>
			{#each data.years as year (year)}
				<option selected={year === data.year}>{year}</option>
			{/each}
		</select>
	</label>
	<label class="flex flex-col gap-1">
		<span class="font-medium">Reste de l’année estimé d’après</span>
		<select name="base" class={fullControl}>
			{#each Object.entries(estimates) as [value, label] (value)}
				<option {value} selected={value === data.estimate}>{label}</option>
			{/each}
		</select>
	</label>
</FilterForm>

<div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
	{#each indicators as indicator (indicator.label)}
		<StatTile
			label={indicator.label}
			cents={indicator.cents}
			note={indicator.note}
			icon={indicator.icon}
		/>
	{/each}
</div>

{#if releaseMissing}
	<p>
		<Badge tone="warning" text="À vérifier" />
		La quote-part de subventions d’investissement {data.year} est à zéro alors qu’il y en avait une l’an
		passé : saisissez-la dans le tableau, sinon le résultat net est sous-estimé.
	</p>
{/if}

{#if data.bridge.length}
	<Card
		title="Ce qui fait bouger l’EBE"
		description="De {data.year - 1} à l’atterrissage {data.year}, effet le plus fort en premier."
	>
		<p class="flex flex-wrap justify-between gap-2 font-semibold">
			EBE {data.year - 1}
			<Money cents={data.statement.totals.ebe.previous} />
		</p>
		<ul class="divide-line divide-y">
			{#each data.bridge as step (step.role)}
				<li class="flex flex-wrap items-center justify-between gap-2 py-1.5">
					{step.label}
					<Badge
						tone={step.deltaCents > 0 ? 'good' : 'bad'}
						text="{step.deltaCents > 0 ? '+' : ''}{formatEuros(step.deltaCents)}"
					/>
				</li>
			{/each}
		</ul>
		<p class="flex flex-wrap justify-between gap-2 font-semibold">
			EBE {data.year} (atterrissage) <Money cents={data.statement.totals.ebe.forecast} />
		</p>
	</Card>
{/if}

{#if !data.rows.length}
	<Card>
		<p>
			Aucun poste de budget. Ajoutez-en ci-dessous, ou reprenez vos données dans Réglages, Reprise
			de données.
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

<div id="poste">
	<Card title={editing ? `Modifier le poste ${editing.name}` : 'Ajouter un poste'}>
		{#key editing?.id}
			<Form action="?/line">
				<input type="hidden" name="line" value={editing?.id ?? ''} />
				<div class="grid gap-3 sm:grid-cols-2">
					<Field label="Nom du poste" name="name" value={editing?.name} required />
					<Field label="Groupe" name="section" value={editing?.section} />
					<Field
						label="Place dans le compte de résultat"
						name="role"
						options={Object.entries(roles)}
						value={editing?.role ?? 'EXTERNAL_COST'}
					/>
					<Field
						label="Prévision de fin d’année"
						name="method"
						options={Object.entries(forecastMethods)}
						value={editing?.method ?? 'REPLAY'}
					/>
				</div>
				<div><Button variant="secondary">Enregistrer le poste</Button></div>
			</Form>
		{/key}
	</Card>
</div>
