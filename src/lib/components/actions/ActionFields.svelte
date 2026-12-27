<script lang="ts">
	import { page } from '$app/state';
	import { actionNatures, repetitionKeys, repetitions } from '#lib/domain/actions';
	import type { ActionFormData } from '#lib/server/team-pages';
	import EquipmentPicker from '../EquipmentPicker.svelte';
	import Field from '../ui/Field.svelte';
	import { field } from '../ui/styles';
	import CheckChips from './CheckChips.svelte';

	let { data }: { data: ActionFormData } = $props();

	const { values } = $derived(data);
	const lists = $derived(page.form?.lists as Record<string, string[]> | undefined);
	let eventId = $derived(String(values.eventId ?? ''));
	const personHint = $derived(
		data.choice === 'propose'
			? 'Vous proposez quelqu’un d’autre que vous : la direction valide.'
			: values.proposedName
				? `${values.proposedName} est proposé·e.`
				: 'Vide : l’action attend quelqu’un.'
	);
	const people = $derived(data.people.map((p): [number, string] => [p.id, p.name]));
	const advanced = $derived(
		Boolean(values.repetition !== 'non' || values.afterId || values.equipmentIds.length)
	);
</script>

<Field label="Ce qu’il faut faire" name="title" required maxlength={200} value={values.title} />
<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
	{#if data.choice === 'fixed'}
		<div class={field}>
			<p class="text-sm font-medium">Responsable</p>
			<p class="flex min-h-11 items-center">{data.fixedName}</p>
			<div></div>
		</div>
	{:else}
		<Field
			label="Responsable"
			name="personId"
			options={[['', 'À désigner'], ...people]}
			value={values.personId ?? ''}
			hint={personHint}
		/>
	{/if}
	<Field
		label="Échéance"
		name="dueDate"
		type="date"
		value={values.dueDate}
		hint="Facultative : sans date, elle prendra celle du jour où on la place."
	/>
	<Field
		label="Durée estimée"
		name="estimated"
		required
		value={values.estimated}
		placeholder="2 h"
		hint="Par exemple 45 min, 2 h, 3 h 30."
	/>
</div>
<CheckChips
	legend="Personnes informées de l’avancement"
	name="watcherIds"
	options={data.people}
	checked={values.watcherIds}
/>
<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
	<Field
		label="Nature"
		name="nature"
		options={Object.entries(actionNatures)}
		value={values.nature}
	/>
	{#if data.parent}
		<div class={field}>
			<p class="text-sm font-medium">Sous-action de</p>
			<p class="flex min-h-11 items-center">{data.parent.title}</p>
			<div></div>
		</div>
	{:else}
		<Field
			label="Événement"
			name="eventId"
			options={[
				['', 'Aucun'],
				...data.events.map((event): [number, string] => [event.id, event.label])
			]}
			bind:value={eventId}
		/>
	{/if}
	<!-- Without JavaScript the event is not known yet: the field stays, and is ignored without one -->
	<Field
		label="Rôle dans l’événement"
		name="role"
		options={[
			...(data.mayRequire
				? [['required', 'Indispensable, à faire avant'] as [string, string]]
				: []),
			['useful', 'Utile, à faire avant'],
			['after', 'À faire après']
		]}
		value={values.role}
		hint={eventId || data.parent
			? undefined
			: 'Sans effet si l’action n’est liée à aucun événement.'}
	/>
</div>
<Field label="Description" name="description" multiline value={values.description} />
<details open={advanced}>
	<summary class="text-primary-dark cursor-pointer py-2 font-medium underline">
		{[data.equipment && 'Matériel', !data.parent && 'répétition', 'dépendance']
			.filter(Boolean)
			.join(', ')
			.replace(/^./, (first) => first.toUpperCase())}
	</summary>
	<div class="mt-2 grid gap-4 sm:grid-cols-2">
		{#if !data.parent}
			<Field
				label="Répétition"
				name="repetition"
				options={repetitionKeys.map((key): [string, string] => [key, repetitions[key].label])}
				value={values.repetition}
				hint="La suivante est créée quand celle-ci est faite. Tous les jours : seulement ceux avec des heures prévues, pour un salarié."
			/>
		{/if}
		<Field
			label="Attend la fin de"
			name="afterId"
			options={[
				['', 'Aucune action'],
				...data.others.map((other): [number, string] => [other.id, other.title])
			]}
			value={values.afterId ?? ''}
		/>
	</div>
	{#if data.equipment}
		<div class="mt-4">
			<input type="hidden" name="withEquipment" value="on" />
			{#if data.maintenanceId}
				<input type="hidden" name="maintenanceId" value={data.maintenanceId} />
			{/if}
			<EquipmentPicker
				equipment={data.equipment}
				selected={lists ? (lists.equipment ?? []).map(Number) : values.equipmentIds}
				legend="Matériel concerné"
				hint="Une maintenance est prévue à l’échéance sur chaque matériel coché. Quand l’action est faite, elle s’écrit dans leur journal. Un matériel décoché garde sa maintenance dans l’inventaire."
			/>
		</div>
	{:else if values.equipmentIds.length}
		<p class="text-muted mt-3 text-sm">Le matériel concerné se change avec l’accès au matériel.</p>
	{/if}
</details>
