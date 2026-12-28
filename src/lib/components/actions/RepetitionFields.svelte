<script lang="ts">
	import { page } from '$app/state';
	import { isIsoDate } from '#lib/domain/dates';
	import { capitalize, fullDay } from '#lib/domain/day-names';
	import {
		previewTurns,
		rankedDays,
		ranks,
		repeats,
		repetitionLabels,
		repetitionText,
		repetitionUnits,
		ruleOf,
		weekdayNames,
		type RepetitionChoice,
		type RepetitionKey,
		type RepetitionUnit
	} from '#lib/domain/repetition';
	import Field from '../ui/Field.svelte';
	import { useMounted } from '../ui/mounted.svelte';
	import { checkChip } from '../ui/styles';

	let { choice, dueDate, today }: { choice: RepetitionChoice; dueDate: string; today: string } =
		$props();

	const mounted = useMounted();
	const uid = $props.id();
	// After an error without JavaScript, what was typed rather than what is saved
	const sent = page.form?.values as Record<string, string> | undefined;
	const sentLists = page.form?.lists as Record<string, string[]> | undefined;

	// svelte-ignore state_referenced_locally
	let key = $state<string>(sent?.repetition ?? choice.key);
	// svelte-ignore state_referenced_locally
	let every = $state<string>(sent?.every ?? String(choice.every));
	// svelte-ignore state_referenced_locally
	let unit = $state<string>(sent?.unit ?? choice.unit);
	// svelte-ignore state_referenced_locally
	let weekdays = $state<string[]>(sentLists ? (sentLists.weekdays ?? []) : choice.weekdays);
	// svelte-ignore state_referenced_locally
	let rank = $state<string>(sent?.rank ?? String(choice.rank));
	// svelte-ignore state_referenced_locally
	let rankDay = $state<string>(sent?.rankDay ?? choice.rankDay);
	// svelte-ignore state_referenced_locally
	let until = $state<string>(sent?.until ?? choice.until);

	const rule = $derived(
		ruleOf({
			key: key as RepetitionKey,
			every: /^[1-9]\d?$/.test(every) ? Number(every) : 0,
			unit: unit as RepetitionUnit,
			weekdays,
			rank: Number(rank),
			rankDay,
			until: isIsoDate(until) ? until : ''
		})
	);
	// Without JavaScript every field is there, and those of another rhythm are ignored
	const all = $derived(!mounted.current);
	const custom = $derived(key === 'autre');
	const weekly = $derived(custom ? unit === 'semaine' : key === 'semaine');
	const monthly = $derived(
		custom ? ['mois', 'an'].includes(unit) : ['mois', 'trimestre', 'semestre', 'an'].includes(key)
	);
	const turns = $derived(previewTurns(rule, isIsoDate(dueDate) ? dueDate : '', today));
</script>

<div class="flex flex-col gap-4">
	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
		<Field
			label="Répétition"
			name="repetition"
			options={repetitionLabels}
			bind:value={key}
			hint={key === 'jour'
				? 'Pour un salarié, seulement les jours avec des heures prévues.'
				: 'La suivante est créée quand celle-ci est faite.'}
		/>
		{#if all || custom}
			<Field
				label="Tous les combien"
				name="every"
				inputmode="numeric"
				maxlength={2}
				bind:value={every}
				hint={all ? 'Seulement pour « Autre rythme… ».' : 'Par exemple 2 pour une fois sur deux.'}
			/>
			<Field
				label="Unité"
				name="unit"
				options={Object.entries(repetitionUnits)}
				bind:value={unit}
			/>
		{/if}
		{#if all || monthly}
			<Field
				label="Quand dans le mois"
				name="rank"
				options={ranks}
				bind:value={rank}
				hint={all ? 'Seulement pour un rythme en mois ou en années.' : undefined}
			/>
			{#if all || rank !== '0'}
				<Field
					label="Quel jour"
					name="rankDay"
					options={rankedDays}
					bind:value={rankDay}
					hint={rankDay === '12345' ? 'Les jours fériés ne sont pas retirés.' : undefined}
				/>
			{/if}
		{/if}
		{#if all || repeats(rule)}
			<Field
				label="Répéter jusqu’au"
				name="until"
				type="date"
				bind:value={until}
				hint="Facultatif, ce jour compris. Vide : sans fin."
			/>
		{/if}
	</div>
	{#if all || weekly}
		<fieldset aria-describedby="{uid}-days">
			<legend class="text-sm font-medium">Quels jours de la semaine</legend>
			<div class="mt-1.5 flex flex-wrap gap-2">
				{#each weekdayNames as name, index (name)}
					<label class={checkChip}>
						<input
							type="checkbox"
							name="weekdays"
							value={String(index + 1)}
							bind:group={weekdays}
						/>
						{capitalize(name)}
					</label>
				{/each}
			</div>
			<p id="{uid}-days" class="text-muted mt-1 text-sm">
				Un ou plusieurs. Aucun : le même jour que l’échéance.{all
					? ' Seulement pour un rythme en semaines.'
					: ''}
			</p>
		</fieldset>
	{/if}
	{#if mounted.current && repeats(rule)}
		<div class="bg-surface rounded-lg p-3" role="status">
			<p class="font-medium">{repetitionText(rule)}</p>
			{#if turns.length}
				<p class="text-muted text-sm">
					{dueDate ? 'Échéances' : 'Échéance choisie pour vous, puis les suivantes'} :
					{turns.map(fullDay).join(', ')}{rule.repeatUntil ? '.' : '…'}
				</p>
			{:else}
				<p class="text-muted text-sm">Indiquez l’échéance pour voir les dates suivantes.</p>
			{/if}
		</div>
	{/if}
</div>
