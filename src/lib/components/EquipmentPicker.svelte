<script lang="ts">
	import { matchesText } from '#lib/domain/search';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';
	import { useMounted } from './ui/mounted.svelte';
	import { fullControl } from './ui/styles';

	interface Props {
		equipment: { id: number; reference: string; name: string; group: string }[];
		selected: number[];
		legend?: string;
		hint?: string;
		/** Parks, ensembles and families, to tick all their equipment at once */
		groups?: { key: string; label: string; ids: number[] }[];
		/** Those already followed as a whole; the form then sends them, under `groupKeys` */
		whole?: string[];
	}

	let {
		equipment,
		selected,
		legend = 'Équipements concernés',
		hint = 'Le montant est réparti à parts égales entre les équipements cochés. Aucun équipement coché : la valeur reste sans équipement, avec son regroupement.',
		groups = [],
		whole
	}: Props = $props();

	const mounted = useMounted();
	let search = $state('');
	let pick = $state('');
	$effect(() => {
		const group = pick ? groups.find((each) => each.key === pick) : undefined;
		if (!group) return;
		checked = [...new Set([...checked, ...group.ids.map(String)])];
		picked = [...new Set([...picked, group.key])];
		pick = '';
	});
	// svelte-ignore state_referenced_locally
	let picked = $state.raw(whole ?? []);
	// A group followed as a whole takes what joined it since
	// svelte-ignore state_referenced_locally
	const start = new Set([
		...selected,
		...groups.filter((group) => whole?.includes(group.key)).flatMap((group) => group.ids)
	]);
	let checked = $state([...start].map(String));
	// svelte-ignore state_referenced_locally
	const first = equipment.filter((item) => start.has(item.id));
	// svelte-ignore state_referenced_locally
	const others = equipment.filter((item) => !start.has(item.id));
	const followed = $derived(
		groups.filter(
			(group) => picked.includes(group.key) && group.ids.every((id) => checked.includes(String(id)))
		)
	);
</script>

<fieldset class="flex flex-col gap-2">
	<legend class="font-medium">{legend}</legend>
	<p class="text-muted text-sm">{hint}</p>
	{#if mounted.current && groups.length}
		<Field
			label="Cocher d’un coup tout un parc, un ensemble ou une famille"
			name="pick"
			options={[['', 'Choisir…'], ...groups.map((g): [string, string] => [g.key, g.label])]}
			bind:value={pick}
			hint="Les équipements sont cochés dans la liste ci-dessous ; vous pouvez ensuite en décocher."
		/>
		<!-- The list may be folded or scrolled: what was ticked is said here -->
		<div class="flex flex-wrap items-center gap-3">
			<p aria-live="polite">
				{checked.length
					? `${checked.length} matériel${checked.length > 1 ? 's' : ''} coché${checked.length > 1 ? 's' : ''}`
					: 'Aucun matériel coché'}
			</p>
			{#if checked.length}
				<Button type="button" variant="secondary" onclick={() => (checked = [])}>
					Tout décocher
				</Button>
			{/if}
		</div>
	{/if}
	{#if whole && followed.length}
		{#each followed as group (group.key)}
			<input type="hidden" name="groupKeys" value={group.key} />
		{/each}
		<p>
			En entier : {followed.map((group) => group.label).join(', ')}. Si l’action se répète, la
			suivante prendra aussi le matériel ajouté entre-temps.
		</p>
	{/if}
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
				<span class="text-sm font-medium">Filtrer les équipements ({checked.length} cochée·s)</span>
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
			aria-label="Liste des équipements"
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
				<p class="text-muted">Aucun équipement pour le moment.</p>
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
