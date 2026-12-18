<script lang="ts">
	import { matchesText } from '#lib/domain/search';
	import { useMounted } from './ui/mounted.svelte';
	import { fullControl } from './ui/styles';

	interface Props {
		equipment: { id: number; reference: string; name: string; group: string }[];
		selected: number[];
		legend?: string;
		hint?: string;
	}

	let {
		equipment,
		selected,
		legend = 'Fiches concernées',
		hint = 'Le montant est réparti à parts égales. Aucune fiche : la valeur reste rattachée à la catégorie.'
	}: Props = $props();

	const mounted = useMounted();
	let search = $state('');
	// svelte-ignore state_referenced_locally
	let checked = $state(selected.map(String));
	// svelte-ignore state_referenced_locally
	const first = equipment.filter((item) => selected.includes(item.id));
	// svelte-ignore state_referenced_locally
	const others = equipment.filter((item) => !selected.includes(item.id));
</script>

<fieldset class="flex flex-col gap-2">
	<legend class="font-medium">{legend}</legend>
	<p class="text-muted text-sm">{hint}</p>
	{#each first as item (item.id)}
		<label class="flex items-center gap-2 py-1 font-medium">
			<input type="checkbox" name="equipment" value={String(item.id)} bind:group={checked} />
			<span>
				{item.name}
				<span class="text-muted text-sm font-normal">
					({item.reference}{item.group && ` · ${item.group}`})
				</span>
			</span>
		</label>
	{/each}
	{#snippet list()}
		{#if mounted.current && others.length > 10}
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Filtrer les fiches ({checked.length} cochée·s)</span>
				<input
					type="search"
					class={fullControl}
					bind:value={search}
					onkeydown={(event) => event.key === 'Enter' && event.preventDefault()}
				/>
			</label>
		{/if}
		<!-- Focusable so keyboard users can scroll the list -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			class="border-line max-h-72 overflow-y-auto rounded-lg border p-3"
			role="group"
			aria-label="Liste des fiches"
			tabindex="0"
		>
			{#each others as item (item.id)}
				<label
					class={[
						'flex items-center gap-2 py-1',
						!checked.includes(String(item.id)) &&
							!matchesText(search, item.name, item.group, item.reference) &&
							'hidden'
					]}
				>
					<input type="checkbox" name="equipment" value={String(item.id)} bind:group={checked} />
					<span>
						{item.name}
						<span class="text-muted text-sm">
							({item.reference}{item.group && ` · ${item.group}`})
						</span>
					</span>
				</label>
			{:else}
				<p class="text-muted">Aucune fiche pour le moment.</p>
			{/each}
		</div>
	{/snippet}
	{#if first.length}
		{#if others.length}
			<details class="flex flex-col gap-2">
				<summary class="cursor-pointer font-medium">
					Ajouter d’autres matériels (facultatif)
				</summary>
				<div class="mt-2 flex flex-col gap-2">{@render list()}</div>
			</details>
		{/if}
	{:else}
		{@render list()}
	{/if}
</fieldset>
