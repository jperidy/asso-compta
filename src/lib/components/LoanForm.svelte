<script lang="ts">
	import { toDecimalString } from '#lib/domain/money';
	import ContactFields from './ContactFields.svelte';
	import Field from './ui/Field.svelte';

	let {
		loan,
		contacts
	}: {
		contacts: { id: number; name: string }[];
		loan?: {
			label: string;
			lender: string;
			contactId?: number | null;
			principalCents: number;
			startDate: string;
			notes: string;
			reference: string;
			rateHundredths: number;
			durationMonths: number;
			firstDueDate: string;
			drawDeadline: string;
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
<ContactFields {contacts} noun="Prêteur" value={loan?.contactId ?? ''} />
{#if loan?.lender && !loan.contactId}
	<input type="hidden" name="lender" value={loan.lender} />
	<p class="text-muted text-sm">
		Prêteur noté jusqu’ici : {loan.lender}. Choisissez le contact correspondant, ou ajoutez-le.
	</p>
{/if}
<div class="grid gap-4 sm:grid-cols-3">
	<Field
		label="Capital emprunté (€)"
		name="principal"
		format="decimal"
		value={loan ? toDecimalString(loan.principalCents) : ''}
		required
	/>
	<Field label="Date du contrat" name="startDate" type="date" value={loan?.startDate} required />
</div>
<fieldset class="flex flex-col gap-4">
	<legend class="font-semibold">Pour calculer l’échéancier</legend>
	<p class="text-muted text-sm">
		Les trois sont écrits sur le contrat. Sans eux, les échéances se saisissent une par une.
	</p>
	<div class="grid gap-4 sm:grid-cols-3">
		<Field
			label="Taux d’intérêt annuel (%)"
			name="rate"
			format="decimal"
			placeholder="Ex. 2,15"
			value={loan?.rateHundredths ? toDecimalString(loan.rateHundredths) : ''}
		/>
		<Field
			label="Durée (mois)"
			name="duration"
			inputmode="numeric"
			placeholder="Ex. 60"
			value={loan?.durationMonths || ''}
		/>
		<Field label="Première échéance" name="firstDueDate" type="date" value={loan?.firstDueDate} />
	</div>
	<div class="grid gap-4 sm:grid-cols-2">
		<Field label="Numéro du prêt" name="reference" value={loan?.reference} />
		<Field
			label="Reste à débloquer avant le"
			name="drawDeadline"
			type="date"
			hint="Seulement si le prêt est versé en plusieurs fois."
			value={loan?.drawDeadline}
		/>
	</div>
</fieldset>
<Field label="Notes" name="notes" multiline value={loan?.notes} />
