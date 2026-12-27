<script lang="ts">
	import { untrack } from 'svelte';
	import { addDays, isIsoDate } from '#lib/domain/dates';
	import { daysBetween } from '#lib/domain/actions';
	import Field from '../ui/Field.svelte';

	interface Props {
		values: { name: string; startDate: string; endDate: string; responsibleId: number | null };
		people: { id: number; name: string }[];
		startDate: string;
	}

	let { values, people, startDate = $bindable() }: Props = $props();

	let endDate = $derived(values.endDate);
	let last = untrack(() => startDate);
	// An event of several days keeps its length when it is moved
	$effect(() => {
		if (!startDate || startDate === last || !isIsoDate(startDate)) return;
		const end = untrack(() => endDate);
		if (end && last) endDate = addDays(startDate, daysBetween(last, end));
		last = startDate;
	});
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<Field label="Nom de l’événement" name="name" required maxlength={200} value={values.name} />
	<Field
		label="Responsable"
		name="responsibleId"
		required
		options={[['', 'Choisir une personne'], ...people.map((p): [number, string] => [p.id, p.name])]}
		value={values.responsibleId ?? ''}
		hint="Suit la préparation, propose des personnes et clôt l’événement."
	/>
	<Field label="Date" name="startDate" type="date" required bind:value={startDate} />
	<Field
		label="Fin"
		name="endDate"
		type="date"
		bind:value={endDate}
		hint="Facultative, pour un événement de plusieurs jours."
	/>
</div>
