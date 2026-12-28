<script lang="ts">
	import Field from '#lib/components/ui/Field.svelte';
	import { toDecimalString } from '#lib/domain/money';

	interface Props {
		grant?: {
			label: string;
			amountCents: number;
			startDate?: string;
			years?: number;
			releasedBeforeCents?: number;
			releasedUntil?: string;
			agreementId?: number | null;
			notes?: string;
		};
		agreements: [number, string][];
	}

	let { grant, agreements }: Props = $props();
	const amount = (cents?: number) => (cents ? toDecimalString(cents) : '');
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<Field
		label="Subvention"
		name="label"
		placeholder="Ex. Région : renouvellement des voiles"
		value={grant?.label ?? ''}
		required
	/>
	<Field
		label="Montant accordé (€)"
		name="amountCents"
		inputmode="decimal"
		value={amount(grant?.amountCents)}
		required
	/>
	<Field
		label="Convention ou décision"
		name="agreementId"
		options={[['', 'Aucune'], ...agreements]}
		value={grant?.agreementId ?? ''}
		hint="La fiche de Conventions qui garde la décision du financeur et ses documents."
	/>
	<Field label="Notes" name="notes" value={grant?.notes ?? ''} />
</div>
<fieldset class="flex flex-col gap-3">
	<legend class="font-medium">Reprise sans matériel de l’inventaire</legend>
	<p class="text-muted text-sm">
		Laissez vide si vous rattachez ensuite le matériel financé : son amortissement donne le rythme.
		Sinon, prenez la date de mise en service du matériel, pas celle du virement.
	</p>
	<div class="grid gap-4 sm:grid-cols-2">
		<Field
			label="Début de la reprise"
			name="startDate"
			type="date"
			value={grant?.startDate ?? ''}
		/>
		<Field
			label="Durée (années)"
			name="years"
			type="number"
			min="1"
			max="50"
			value={grant?.years || ''}
		/>
	</div>
</fieldset>
<fieldset class="flex flex-col gap-3">
	<legend class="font-medium">Subvention plus ancienne que ce logiciel</legend>
	<p class="text-muted text-sm">
		D’après le tableau du cabinet ; laissez vide pour une nouvelle aide.
	</p>
	<div class="grid gap-4 sm:grid-cols-2">
		<Field
			label="Déjà repris (€)"
			name="releasedBeforeCents"
			inputmode="decimal"
			value={amount(grant?.releasedBeforeCents)}
		/>
		<Field
			label="Fin du dernier exercice repris"
			name="releasedUntil"
			type="date"
			value={grant?.releasedUntil ?? ''}
		/>
	</div>
</fieldset>
