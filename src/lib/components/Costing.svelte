<script lang="ts">
	import {
		expenseItems,
		expenseKeys,
		minimumPrice,
		priceCheck,
		type CostingSettings,
		type ExpenseItem,
		type StaffTime
	} from '#lib/domain/costing';
	import { formatEuros, parseHundredths, toDecimalString } from '#lib/domain/money';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';

	export interface CostingData {
		rates: ({ id: number; name: string } & Omit<StaffTime, 'days' | 'extraHours'>)[];
		settings: CostingSettings;
		input: {
			staff: { staffRateId: number; days: number; extraHours: number }[];
			equipmentDays: number;
			expenses: Record<ExpenseItem, number>;
			subcontractingCents: number;
		} | null;
	}

	interface Props {
		costing: CostingData;
		totals: { subtotalCents: number; totalCents: number };
		participants: number | null;
		minParticipants: number | null;
	}

	let { costing, totals, participants, minParticipants }: Props = $props();

	const decimal = (value: number) => (value ? String(value).replace('.', ',') : '');
	const blank = () => ({ staffRateId: '', days: '', extraHours: '' });
	// The form is seeded once from the record being edited, then owned by the user
	// svelte-ignore state_referenced_locally
	const saved = costing.input;
	let rows = $state([
		...(saved?.staff.map((s) => ({
			staffRateId: String(s.staffRateId),
			days: decimal(s.days),
			extraHours: decimal(s.extraHours)
		})) ?? []),
		blank()
	]);
	let equipmentDays = $state(decimal(saved?.equipmentDays ?? 0));
	let expenses = $state(
		Object.fromEntries(
			expenseKeys.map((key) => [key, decimal((saved?.expenses[key] ?? 0) / 100)])
		) as Record<ExpenseItem, string>
	);
	let subcontracting = $state(decimal((saved?.subcontractingCents ?? 0) / 100));

	const amount = (value: string) => parseHundredths(value || '0') ?? 0;

	const price = $derived(
		minimumPrice(
			{
				staff: rows.flatMap((row) => {
					const rate = costing.rates.find((r) => String(r.id) === row.staffRateId);
					if (!rate) return [];
					return [
						{ ...rate, days: amount(row.days) / 100, extraHours: amount(row.extraHours) / 100 }
					];
				}),
				equipmentDays: amount(equipmentDays) / 100,
				expensesCents: expenseKeys.reduce((sum, key) => sum + amount(expenses[key]), 0),
				subcontractingCents: amount(subcontracting)
			},
			costing.settings
		)
	);
	const check = $derived(priceCheck(price, totals, participants ?? 0));

	const messages = {
		unknown: 'Indiquez les moyens mobilisés pour connaître le prix minimum.',
		loss: 'Le montant ne couvre même pas les coûts.',
		low: 'Le montant couvre les coûts mais pas la marge.',
		ok: 'Le montant couvre les coûts et la marge.'
	};
	const colours = {
		unknown: 'border-slate-300 bg-slate-50',
		loss: 'border-red-300 bg-red-50 text-red-900',
		low: 'border-amber-300 bg-amber-50 text-amber-950',
		ok: 'border-green-300 bg-green-50 text-green-900'
	};
</script>

{#if !costing.rates.length}
	<p>
		Aucun coût du personnel n’est enregistré :
		<a href="/reglages/prix" target="_blank">les ajouter (nouvel onglet)</a>.
	</p>
{/if}
{#each rows as row, index (row)}
	<fieldset class="grid items-start gap-3 sm:grid-cols-3">
		<legend class="sr-only">Intervention {index + 1}</legend>
		<Field
			label="Personne {index + 1}"
			name="staffRateId"
			options={[['', '-'], ...costing.rates.map((r): [number, string] => [r.id, r.name])]}
			bind:value={row.staffRateId}
		/>
		<Field label="Jours" name="days" format="decimal" bind:value={row.days} />
		<Field label="Heures en plus" name="extraHours" format="decimal" bind:value={row.extraHours} />
	</fieldset>
{/each}
<div>
	<Button type="button" variant="secondary" onclick={() => rows.push(blank())}>
		Ajouter une personne
	</Button>
</div>
<h3 class="font-semibold">Frais de la prestation</h3>
<div class="grid items-start gap-3 sm:grid-cols-2">
	{#each expenseKeys as key (key)}
		<Field label="{expenseItems[key]} (€)" name={key} format="decimal" bind:value={expenses[key]} />
	{/each}
	<Field
		label="Sous-traitance (€)"
		name="subcontracting"
		format="decimal"
		bind:value={subcontracting}
	/>
	<Field
		label="Jours de matériel"
		name="equipmentDays"
		format="decimal"
		hint="Usure de la flotte et du matériel"
		bind:value={equipmentDays}
	/>
</div>

{#if check.level !== 'unknown'}
	<dl class="border-line grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 rounded-xl border p-4">
		<dt>Personnel</dt>
		<dd class="text-right">{formatEuros(price.staffCents)}</dd>
		<dt>Usure du matériel</dt>
		<dd class="text-right">{formatEuros(price.equipmentCents)}</dd>
		<dt>Frais et sous-traitance</dt>
		<dd class="text-right">
			{formatEuros(price.directCents - price.staffCents - price.equipmentCents)}
		</dd>
		<dt>Frais de structure</dt>
		<dd class="text-right">{formatEuros(price.overheadCents)}</dd>
		<dt>Marge</dt>
		<dd class="text-right">{formatEuros(price.marginCents)}</dd>
		<dt class="font-semibold">Prix minimum</dt>
		<dd class="text-right font-semibold">{formatEuros(price.minimumCents)}</dd>
	</dl>
{/if}
{#if !costing.settings.annualOverheadCents || !costing.settings.annualOtherCostsCents}
	<p class="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
		Les frais de structure (assurances, comptable, informatique…) ne sont pas pris en compte :
		<a href="/reglages/prix" target="_blank">les renseigner (nouvel onglet)</a>.
	</p>
{/if}

<div class="rounded-xl border p-4 {colours[check.level]}" role="status">
	<p class="font-semibold">{messages[check.level]}</p>
	{#if check.level !== 'unknown'}
		<p>
			Montant {formatEuros(totals.totalCents)} · Coût de revient {formatEuros(price.costCents)} · Prix
			minimum <strong>{formatEuros(price.minimumCents)}</strong> · Remise maximale
			{toDecimalString(check.maxDiscountBasisPoints)} %
		</p>
		{#if check.requiredParticipants}
			<p>
				Participants nécessaires : {check.requiredParticipants}.
				{#if !minParticipants}
					Indiquez un effectif minimum garanti.
				{:else if minParticipants < check.requiredParticipants}
					L’effectif minimum garanti ({minParticipants}) est trop bas.
				{/if}
			</p>
		{/if}
	{/if}
</div>
