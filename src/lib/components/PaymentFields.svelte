<script lang="ts">
	import { today } from '#lib/domain/dates';
	import { paymentMethods } from '#lib/domain/labels';
	import Field from './ui/Field.svelte';
</script>

<div class="grid gap-4 sm:grid-cols-3">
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
