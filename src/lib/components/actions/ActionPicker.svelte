<script lang="ts">
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { plural } from '#lib/domain/actions';
	import { shortDay } from '#lib/domain/day-names';
	import { matchesText } from '#lib/domain/search';
	import type { ActionFormData } from '#lib/server/team-pages';
	import Button from '../ui/Button.svelte';
	import { useMounted } from '../ui/mounted.svelte';
	import { fullControl } from '../ui/styles';

	type Choice = ActionFormData['others'][number];

	interface Props {
		/** Those still to be done, and those already chosen */
		actions: Choice[];
		selected: number[];
		/** The actions of the same event are put forward */
		eventId: number | null;
	}

	let { actions, selected, eventId }: Props = $props();

	const shownAtOnce = 8;
	const uid = $props.id();
	const mounted = useMounted();
	// svelte-ignore state_referenced_locally
	let chosenIds = $state.raw(selected);
	let query = $state('');
	let search = $state<HTMLInputElement>();

	const error = $derived(page.form?.errors?.afterIds as string | undefined);
	const chosen = $derived(actions.filter((one) => chosenIds.includes(one.id)));
	const found = $derived(
		actions
			.filter((one) => !one.over && !chosenIds.includes(one.id))
			.filter((one) => matchesText(query, one.title, one.event, one.responsible))
			.sort((a, b) => Number(isClose(b)) - Number(isClose(a)))
	);

	const isClose = (one: Choice) => eventId !== null && one.eventId === eventId;

	const detail = (one: Choice) =>
		[
			one.over ? one.over : one.dueDate ? `échéance le ${shortDay(one.dueDate)}` : 'sans date',
			one.responsible || 'sans responsable',
			one.event
		]
			.filter(Boolean)
			.join(' · ');

	/** The form learns that it changed, then the keyboard is back in the search */
	async function update(next: number[]) {
		chosenIds = next;
		await tick();
		search?.dispatchEvent(new Event('change', { bubbles: true }));
		search?.focus();
	}
</script>

<fieldset class="flex flex-col gap-3" aria-describedby={error ? `${uid}-error` : undefined}>
	<legend class="mb-1.5 text-sm font-medium">Attend la fin de</legend>
	{#if mounted.current}
		{#if chosen.length}
			<ul class="flex flex-wrap gap-2">
				{#each chosen as one (one.id)}
					<li>
						<input type="hidden" name="afterIds" value={one.id} />
						<button
							type="button"
							class="border-primary bg-primary-soft flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 text-left"
							aria-label="Ne plus attendre {one.title}"
							onclick={() => update(chosenIds.filter((id) => id !== one.id))}
						>
							{one.title}{one.over ? ` (${one.over})` : ''} <span aria-hidden="true">×</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
		<input
			bind:this={search}
			type="search"
			class={fullControl}
			placeholder="Titre, événement ou responsable…"
			aria-label="Chercher une action à attendre"
			aria-describedby="{uid}-state"
			autocomplete="off"
			bind:value={query}
			onkeydown={(event) => event.key === 'Enter' && event.preventDefault()}
		/>
		<p id="{uid}-state" role="status" class="text-muted text-sm">
			{#if !found.length}
				{query ? 'Aucune action à faire ne correspond.' : 'Aucune autre action à faire.'}
			{:else if found.length > shownAtOnce}
				{plural(found.length, 'action')} à faire, les {shownAtOnce} premières sont affichées : tapez un
				mot pour trouver les autres.
			{:else}
				{plural(found.length, 'action')} à faire.
			{/if}
		</p>
		{#if found.length}
			<ul class="divide-line border-line divide-y rounded-lg border">
				{#each found.slice(0, shownAtOnce) as one (one.id)}
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<span class="min-w-0">
							<span class="block font-medium break-words">{one.title}</span>
							<span class="text-muted block text-sm break-words">{detail(one)}</span>
						</span>
						<Button
							type="button"
							variant="secondary"
							aria-label="Attendre {one.title}"
							onclick={() => update([...chosenIds, one.id])}
						>
							Ajouter
						</Button>
					</li>
				{/each}
			</ul>
		{/if}
	{:else}
		<!-- Focusable so keyboard users can scroll the list -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			class="border-line max-h-72 overflow-y-auto rounded-lg border p-3"
			role="group"
			aria-label="Actions à faire"
			tabindex="0"
		>
			{#each actions as one (one.id)}
				<label class="flex items-center gap-2 py-1">
					<input
						type="checkbox"
						name="afterIds"
						value={one.id}
						checked={selected.includes(one.id)}
					/>
					<span>{one.title} <span class="text-muted text-sm">({detail(one)})</span></span>
				</label>
			{:else}
				<p class="text-muted">Aucune autre action à faire.</p>
			{/each}
		</div>
	{/if}
	{#if error}<p id="{uid}-error" class="text-sm font-medium text-red-800">{error}</p>{/if}
</fieldset>
