<script lang="ts">
	import { tick } from 'svelte';
	import type { ListEntry } from '#lib/server/services/mail-lists';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';
	import { useMounted } from './ui/mounted.svelte';
	import { fullControl } from './ui/styles';

	/** `inside`: the keys of those already in the list, shown as such */
	let { inside = [] }: { inside?: string[] } = $props();

	const uid = $props.id();
	const mounted = useMounted();
	let chosen = $state.raw<ListEntry[]>([]);
	let query = $state('');
	let found = $state.raw<ListEntry[] | null>(null);
	let failed = $state(false);
	let search = $state<HTMLInputElement>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	let asked = 0;

	function look() {
		clearTimeout(timer);
		const wanted = query.trim();
		const mine = ++asked;
		if (wanted.length < 2) {
			[found, failed] = [null, false];
			return;
		}
		timer = setTimeout(async () => {
			try {
				const response = await fetch(
					`/communication/listes/chercher?q=${encodeURIComponent(wanted)}`
				);
				if (!response.ok) throw new Error(String(response.status));
				const rows = (await response.json()) as ListEntry[];
				if (mine === asked) [found, failed] = [rows, false];
			} catch {
				if (mine === asked) [found, failed] = [null, true];
			}
		}, 250);
	}

	const taken = (key: string) => inside.includes(key) || chosen.some((c) => c.key === key);

	/** The form learns that it changed, then the keyboard is back in the search for the next name */
	async function update(next: ListEntry[]) {
		chosen = next;
		await tick();
		search?.dispatchEvent(new Event('change', { bubbles: true }));
		search?.focus();
	}
</script>

{#if mounted.current}
	<fieldset class="flex flex-col gap-3">
		<legend class="mb-1.5 text-sm font-medium">Choisir dans les contacts</legend>
		<input
			bind:this={search}
			type="search"
			class={fullControl}
			placeholder="Nom, prénom ou adresse e-mail…"
			aria-label="Chercher un contact à ajouter"
			aria-describedby="{uid}-state"
			autocomplete="off"
			bind:value={query}
			oninput={look}
			onkeydown={(event) => event.key === 'Enter' && event.preventDefault()}
		/>
		<p id="{uid}-state" role="status" class="text-muted text-sm">
			{#if failed}
				La recherche n’a pas répondu. Réessayez, ou saisissez les adresses ci-dessous.
			{:else if found}
				{found.length
					? `${found.length} contact${found.length > 1 ? 's' : ''} trouvé${found.length > 1 ? 's' : ''}`
					: 'Aucun contact ne correspond : saisissez son adresse ci-dessous.'}
			{:else}
				Tapez au moins deux lettres.
			{/if}
		</p>
		{#if found?.length}
			<ul class="divide-line border-line max-h-80 divide-y overflow-y-auto rounded-lg border">
				{#each found as entry (entry.key)}
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<span class="min-w-0">
							<span class="block font-medium break-words">{entry.name}</span>
							<span class="text-muted block text-sm break-all">
								{entry.email || 'Sans adresse e-mail'}
							</span>
						</span>
						{#if taken(entry.key)}
							<span class="text-muted shrink-0 px-4 text-sm">
								{inside.includes(entry.key) ? 'Déjà membre' : 'Choisi'}
							</span>
						{:else}
							<Button
								type="button"
								variant="secondary"
								aria-label="Ajouter {entry.name}"
								onclick={() => update([...chosen, entry])}
							>
								Ajouter
							</Button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if chosen.length}
			<div class="bg-surface flex flex-col gap-2 rounded-lg p-3">
				<p class="text-sm font-medium">
					{chosen.length} contact{chosen.length > 1 ? 's' : ''} choisi{chosen.length > 1 ? 's' : ''}
				</p>
				<ul class="flex flex-wrap gap-2">
					{#each chosen as entry (entry.key)}
						<li>
							<input type="hidden" name="member" value={entry.key} />
							<button
								type="button"
								class="border-line hover:border-primary flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-white px-4 text-left"
								aria-label="Retirer {entry.name}"
								onclick={() => update(chosen.filter((c) => c.key !== entry.key))}
							>
								{entry.name} <span aria-hidden="true">×</span>
							</button>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</fieldset>
{/if}
<Field
	label={mounted.current ? 'Ou saisir des adresses' : 'Adresses e-mail'}
	name="addresses"
	multiline
	rows={4}
	placeholder="Ex. camille@exemple.fr"
	hint="Une par ligne, ou séparées par des virgules : une liste copiée d’une messagerie convient. Ces personnes n’ont pas besoin d’être dans les contacts."
/>
