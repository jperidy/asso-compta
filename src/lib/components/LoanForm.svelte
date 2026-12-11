<script lang="ts">
	import { toDecimalString } from '#lib/domain/money';
	import Field from './ui/Field.svelte';

	let {
		loan
	}: {
		loan?: {
			label: string;
			lender: string;
			principalCents: number;
			startDate: string;
			notes: string;
		};
	} = $props();
</script>

<Field
	label="Nom de l’emprunt"
	name="label"
	placeholder="Ex. Prêt du bateau"
	value={loan?.label}
	required
/>
<div class="grid gap-4 sm:grid-cols-3">
	<Field label="Prêteur" name="lender" placeholder="Ex. la banque" value={loan?.lender} />
	<Field
		label="Capital emprunté (€)"
		name="principal"
		format="decimal"
		value={loan ? toDecimalString(loan.principalCents) : ''}
		required
	/>
	<Field label="Date de déblocage" name="startDate" type="date" value={loan?.startDate} required />
</div>
<Field label="Notes" name="notes" multiline value={loan?.notes} />
