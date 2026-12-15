<script lang="ts">
	import Field from '#lib/components/ui/Field.svelte';
	import {
		contractKinds,
		conventions,
		leaveDaysFor,
		leavePeriods,
		sport
	} from '#lib/domain/worktime';
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<Field label="Type de contrat" name="kind" options={Object.entries(contractKinds)} value="CDI" />
	<Field
		label="Convention collective"
		name="convention"
		options={Object.entries(conventions)}
		value="SPORT"
	/>
	<Field label="Début du contrat" name="startDate" type="date" required />
	<Field label="Fin du contrat" name="endDate" type="date" hint="Vide pour un CDI." />
	<Field label="Heures par semaine" name="weekly" value="35" required />
	<Field
		label="Heures par an"
		name="annual"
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
		value="5"
		hint="Les congés se comptent dans les mêmes jours : 25 sur 5 jours, 30 sur 6."
	/>
	<Field
		label="Jours de congés par an"
		name="leaveDays"
		inputmode="numeric"
		hint="Vide : {leaveDaysFor(5)} sur 5 jours par semaine, {leaveDaysFor(6)} sur 6."
	/>
	<Field
		label="Période des congés"
		name="leaveStartMonth"
		options={Object.entries(leavePeriods)}
		value="6"
		hint="Une autre période que la convention s’inscrit au contrat."
	/>
</div>
<label class="flex gap-3">
	<input type="checkbox" name="modulated" checked />
	<span>
		Heures modulées : elles se répartissent sur l’année, dans les limites de la convention
	</span>
</label>
