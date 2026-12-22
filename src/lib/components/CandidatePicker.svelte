<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import {
		gapToleranceCents,
		matchesSearch,
		toleranceLabel,
		whyProposed,
		type Candidate
	} from '#lib/domain/bank';
	import { formatDate } from '#lib/domain/dates';

	type Choice = Candidate & { named: boolean; cited: boolean; difference: number };

	let {
		choices,
		amountCents,
		href
	}: { choices: Choice[]; amountCents: number; href: (key: string) => string } = $props();

	const mounted = useMounted();
	let chosen = $state<string[]>([]);
	let filter = $state('');
	let onlyTied = $state(false);
	let onlyExact = $state(false);
	let showUnlikely = $state(false);

	// Neither the name nor the number is found and the gap is bigger than the operation itself
	const unlikely = (choice: Choice) =>
		!choice.named && !choice.cited && Math.abs(choice.difference) > Math.abs(amountCents);
	const unlikelyCount = $derived(choices.filter(unlikely).length);

	const total = $derived(
		choices.filter((c) => chosen.includes(c.key)).reduce((sum, c) => sum + c.amountCents, 0)
	);
	const difference = $derived(amountCents - total);
	const acceptable = $derived(chosen.length > 0 && Math.abs(difference) <= gapToleranceCents);
	const matchesFilter = (choice: Choice) =>
		!filter.trim() ||
		matchesSearch(choice.name, filter) ||
		(Math.abs(choice.amountCents) / 100).toFixed(2).includes(filter.trim().replace(',', '.'));
	// What was chosen stays in view, whatever the filters say
	const shown = (choice: Choice) =>
		chosen.includes(choice.key) ||
		(matchesFilter(choice) &&
			(!mounted.current || showUnlikely || !unlikely(choice)) &&
			(!onlyTied || choice.named || choice.cited) &&
			(!onlyExact || Math.abs(choice.difference) <= gapToleranceCents));
</script>

<Form action="?/reconcile" class="flex flex-col gap-3">
	{#if mounted.current}
		<label class="flex flex-col gap-1">
			<span class="font-medium">Filtrer la liste</span>
			<input type="search" class={fullControl} bind:value={filter} />
			<span class="text-muted text-sm">
				Fournisseur, libellé ou montant. Les éléments cochés restent affichés.
			</span>
		</label>
		<div class="flex flex-wrap gap-x-6 gap-y-2">
			<label class="flex gap-2">
				<input type="checkbox" bind:checked={onlyExact} /> Même montant seulement
			</label>
			<label class="flex gap-2">
				<input type="checkbox" bind:checked={onlyTied} /> Nom ou numéro retrouvé seulement
			</label>
			{#if unlikelyCount}
				<label class="flex gap-2">
					<input type="checkbox" bind:checked={showUnlikely} /> Afficher aussi les {unlikelyCount} éléments
					sans rapport apparent
				</label>
			{/if}
		</div>
	{/if}
	<fieldset class="flex flex-col gap-2">
		<legend class="font-medium">
			Éléments réglés par cette opération (le total doit être égal à
			<Money cents={amountCents} />, à {toleranceLabel} près)
		</legend>
		<ul class="divide-line max-h-96 divide-y overflow-y-auto">
			{#each choices as choice (choice.key)}
				<li class="py-1.5" hidden={!shown(choice)}>
					<label class="flex gap-2">
						<input type="checkbox" name="key" value={choice.key} bind:group={chosen} />
						<span>
							{formatDate(choice.date)} - {choice.name} - <Money cents={choice.amountCents} />
							<span class="text-muted block text-sm">
								{choice.paid ? 'Déjà payée ou saisie' : 'À payer'}
								{#if !choice.paid && choice.dueDate}, échéance le {formatDate(choice.dueDate)}{/if}
								{#if whyProposed(choice).length}· {whyProposed(choice).join(', ')}{/if}
								{#if choice.difference && choice.difference !== 0}
									· écart de <Money cents={Math.abs(choice.difference)} />
								{/if}
							</span>
						</span>
					</label>
					<a class="ml-6 text-sm" href={href(choice.key)}>Voir</a>
				</li>
			{/each}
		</ul>
		{#if !choices.length}
			<p class="text-muted">Rien à proposer : toutes les factures sont déjà rapprochées.</p>
		{/if}
	</fieldset>
	{#if mounted.current}
		<p role="status" class="rounded-md border border-slate-300 bg-slate-50 p-3">
			{#if !chosen.length}
				Cochez au moins un élément.
			{:else}
				Sélection : <Money cents={total} /> pour <Money cents={amountCents} />.
				{#if difference === 0}
					Le total correspond exactement.
				{:else if acceptable}
					Écart de <Money cents={Math.abs(difference)} /> : il sera enregistré à part.
				{:else}
					Écart de <Money cents={Math.abs(difference)} /> : trop important pour valider.
				{/if}
			{/if}
		</p>
	{/if}
	<div>
		<Button>Rapprocher la sélection</Button>
	</div>
</Form>
