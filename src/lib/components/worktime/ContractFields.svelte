<script lang="ts">
	import Field from '#lib/components/ui/Field.svelte';
	import {
		contractKinds,
		conventions,
		formatDuration,
		leaveDaysFor,
		leavePeriods,
		sport
	} from '#lib/domain/worktime';

	interface Props {
		contract?: {
			kind: string;
			convention: string;
			startDate: string;
			endDate: string;
			weeklyMinutes: number;
			annualMinutes: number;
			modulated: boolean;
			leaveDays: number;
			leaveStartMonth: number;
			workDays: number;
		};
	}

	let { contract }: Props = $props();
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<Field
		label="Type de contrat"
		name="kind"
		options={Object.entries(contractKinds)}
		value={contract?.kind ?? 'CDI'}
	/>
	<Field
		label="Convention collective"
		name="convention"
		options={Object.entries(conventions)}
		value={contract?.convention ?? 'SPORT'}
	/>
	<Field
		label="Début du contrat"
		name="startDate"
		type="date"
		value={contract?.startDate}
		required
	/>
	<Field
		label="Fin du contrat"
		name="endDate"
		type="date"
		value={contract?.endDate}
		hint="Vide pour un CDI."
	/>
	<Field
		label="Heures par semaine"
		name="weekly"
		value={contract ? formatDuration(contract.weeklyMinutes) : '35'}
		required
	/>
	<Field
		label="Heures par an"
		name="annual"
		value={contract ? String(contract.annualMinutes / 60) : ''}
		inputmode="numeric"
		hint="Vide : calculé d’après la semaine ({sport.annualMinutes / 60} h à temps plein)."
	/>
	<Field
		label="Jours travaillés par semaine"
		name="workDays"
		options={[
			[5, '5 jours, du lundi au vendredi'],
			[6, '6 jours, du lundi au samedi']
		]}
		value={String(contract?.workDays ?? 5)}
		hint="Les congés se comptent dans les mêmes jours : 25 sur 5 jours, 30 sur 6."
	/>
	<Field
		label="Jours de congés par an"
		name="leaveDays"
		inputmode="numeric"
		value={contract ? String(contract.leaveDays) : ''}
		hint="Vide : {leaveDaysFor(5)} sur 5 jours par semaine, {leaveDaysFor(6)} sur 6."
	/>
	<Field
		label="Période des congés"
		name="leaveStartMonth"
		options={Object.entries(leavePeriods)}
		value={String(contract?.leaveStartMonth ?? 6)}
		hint="Une autre période que la convention s’inscrit au contrat."
	/>
</div>
<label class="flex gap-3">
	<input type="checkbox" name="modulated" checked={contract?.modulated ?? true} />
	<span>
		Heures modulées : elles se répartissent sur l’année, dans les limites de la convention
	</span>
</label>
