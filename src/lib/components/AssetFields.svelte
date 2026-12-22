<script lang="ts">
	import AccountField from './AccountField.svelte';
	import Field from './ui/Field.svelte';
	import { toDecimalString } from '#lib/domain/money';

	interface Props {
		line?: {
			years: number;
			accountCode: string;
			investmentItemId: number | null;
			amountCents: number;
		};
		usualAccounts: { code: string; label: string }[];
		accounts: { code: string; label: string }[];
		investments: { id: number; year: number; label: string }[];
		/** What a new value takes from the invoice it comes from */
		invoice?: { amountCents: number; valueCents?: number; accountCode: string } | null;
		required?: boolean;
	}

	let { line, accounts, usualAccounts, investments, invoice, required }: Props = $props();

	const amount = $derived(line?.amountCents ?? invoice?.valueCents ?? invoice?.amountCents);
	const accountCode = $derived(line ? line.accountCode : (invoice?.accountCode ?? ''));
</script>

<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
	<Field
		label="Montant (€)"
		name="amount"
		format="signed"
		value={amount === undefined ? '' : toDecimalString(amount)}
		{required}
	/>
	<Field
		label="Durée d’amortissement (années)"
		name="years"
		format="integer"
		value={line ? (line.years ? String(line.years) : '') : '5'}
		hint="Vide : pas amorti"
	/>
	<AccountField usual={usualAccounts} {accounts} value={accountCode} />
	{#if investments.length}
		<Field
			label="Prévu au plan d’investissement"
			name="investmentItemId"
			options={[
				['', 'Non'],
				...investments.map((i): [number, string] => [i.id, `${i.year} · ${i.label}`])
			]}
			value={String(line?.investmentItemId ?? '')}
		/>
	{/if}
</div>
