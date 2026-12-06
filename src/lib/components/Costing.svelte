<script lang="ts">
	import {
		expenseItems,
		expenseKeys,
		minimumPrice,
		type CostingSettings,
		type ExpenseItem,
		type StaffTime
	} from '#lib/domain/costing';
	import { parseHundredths } from '#lib/domain/money';
	import PriceVerdict from './PriceVerdict.svelte';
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
		totals?: { subtotalCents: number; totalCents: number } | null;
		participants?: number | null;
		minParticipants?: number | null;
	}

	let { costing, totals = null, participants = null, minParticipants = null }: Props = $props();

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

<PriceVerdict {price} {totals} {participants} {minParticipants} />
{#if !costing.settings.annualOverheadCents || !costing.settings.annualOtherCostsCents}
	<p class="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
		Les frais de structure (assurances, comptable, informatique…) ne sont pas pris en compte :
		<a href="/reglages/prix" target="_blank">les renseigner (nouvel onglet)</a>.
	</p>
{/if}
