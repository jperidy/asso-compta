<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { absenceLetter, absenceOf } from '#lib/domain/worktime';
	import { cellStyle, stateNames, type CellView } from './cells';

	interface Props {
		cell: CellView;
		onchange: (key: string, value: string) => void;
		/** Whose day it is, when several people are on the page */
		who?: string;
		class?: string;
		/** Classes of the list of absences; without any, there is only the field */
		list?: string;
		numeric?: boolean;
	}

	let { cell, onchange, who = '', class: classes = '', list, numeric }: Props = $props();

	const name = $derived(`${who ? `${who}, ` : ''}${formatDate(cell.date)}`);
	const about = $derived([stateNames[cell.state], cell.holiday].filter(Boolean).join(', '));
	const shape = $derived(
		`w-full min-w-0 rounded-md border p-0 text-center font-bold ${cellStyle(cell)} ${classes}`
	);
</script>

{#if cell.editable}
	<input type="hidden" name="was-{cell.key}" value={cell.shown} />
	<input
		name="cell-{cell.key}"
		value={cell.value}
		oninput={(event) => onchange(cell.key, event.currentTarget.value)}
		aria-label="{name}, {about}"
		aria-invalid={cell.invalid || undefined}
		title={cell.trace || cell.holiday || undefined}
		inputmode={numeric ? 'decimal' : undefined}
		autocomplete="off"
		maxlength="5"
		class={shape}
	/>
	{#if list !== undefined}
		<select
			name="abs-{cell.key}"
			aria-label="Absence, {name}"
			value={absenceLetter(absenceOf(cell.value))}
			onchange={(event) => onchange(cell.key, event.currentTarget.value)}
			class="border-line h-11 rounded-md border bg-white px-1 text-sm {list}"
		>
			<option value="">Travail</option>
			<option value="C">Congé</option>
			<option value="M">Maladie</option>
			<option value="F">Férié, repos</option>
			<option value="A">Autre</option>
		</select>
	{/if}
{:else}
	<span class="flex items-center justify-center {shape}" title={cell.trace || undefined}>
		{cell.value}<span class="sr-only"> {name}, {about}</span>
	</span>
{/if}
