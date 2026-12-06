<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { gapToleranceCents, matchesSearch, type Candidate } from '#lib/domain/bank';
	import { formatDate } from '#lib/domain/dates';

	type Choice = Candidate & { named: boolean };

	let {
		choices,
		amountCents,
		href
	}: { choices: Choice[]; amountCents: number; href: (key: string) => string } = $props();

	const mounted = useMounted();
	let chosen = $state<string[]>([]);
	let filter = $state('');

	const total = $derived(
		choices.filter((c) => chosen.includes(c.key)).reduce((sum, c) => sum + c.amountCents, 0)
	);
	const difference = $derived(amountCents - total);
	const acceptable = $derived(chosen.length > 0 && Math.abs(difference) <= gapToleranceCents);
	const shown = (choice: Choice) =>
		!filter.trim() ||
		chosen.includes(choice.key) ||
		matchesSearch(choice.name, filter) ||
		(Math.abs(choice.amountCents) / 100).toFixed(2).includes(filter.trim().replace(',', '.'));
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
	{/if}
	<fieldset class="flex flex-col gap-2">
		<legend class="font-medium">
			Éléments réglés par cette opération (le total doit être égal à
			<Money cents={amountCents} />, à {gapToleranceCents / 100} € près)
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
								{#if choice.named}- nom retrouvé dans le libellé de l’opération{/if}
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
