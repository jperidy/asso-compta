<script lang="ts">
	import { initials } from '#lib/domain/actions';
	import Badge from '../ui/Badge.svelte';

	let {
		person,
		bare = false
	}: {
		person: { id: number; name: string } | null;
		/** Initials only: the name is said to screen readers */
		bare?: boolean;
	} = $props();

	const colours = [
		'bg-indigo-700',
		'bg-teal-700',
		'bg-pink-700',
		'bg-amber-700',
		'bg-slate-600',
		'bg-rose-800',
		'bg-sky-700',
		'bg-violet-700'
	];
	const circle =
		'inline-grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold';
</script>

{#if person}
	<span class={['inline-flex items-center gap-2', bare ? 'relative shrink-0' : 'min-w-0']}>
		<span
			class="{circle} text-white {colours[person.id % colours.length]}"
			title={person.name}
			aria-hidden="true"
		>
			{initials(person.name)}
		</span>
		<span class={bare ? 'sr-only' : ''}>{person.name}</span>
	</span>
{:else if bare}
	<span
		class="{circle} border border-dashed border-slate-500 text-slate-700"
		title="Sans responsable"
	>
		<span aria-hidden="true">?</span><span class="sr-only">Sans responsable</span>
	</span>
{:else}
	<Badge tone="warning" text="Sans responsable" />
{/if}
