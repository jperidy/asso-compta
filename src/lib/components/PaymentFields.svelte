<script lang="ts">
	import { today } from '#lib/domain/dates';
	import { paymentMethods } from '#lib/domain/labels';
	import { toDecimalString } from '#lib/domain/money';
	import Field from './ui/Field.svelte';

	interface Props {
		/** Offers the amount paid, for what is left to pay; a payment settles the whole when absent */
		leftCents?: number;
	}

	let { leftCents }: Props = $props();
</script>

<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
	{#if leftCents !== undefined}
		<Field
			label="Montant payé"
			name="amount"
			value={toDecimalString(Math.abs(leftCents))}
			hint="Le reste à payer par défaut ; moins pour un paiement partiel"
			required
		/>
	{/if}
	<Field
		label="Date du paiement"
		name="paymentDate"
		type="date"
		value={today()}
		max={today()}
		required
	/>
	<Field
		label="Moyen de paiement"
		name="paymentMethod"
		options={Object.entries(paymentMethods)}
		value="TRANSFER"
	/>
	<Field label="Référence" name="paymentReference" hint="Facultatif" />
</div>
