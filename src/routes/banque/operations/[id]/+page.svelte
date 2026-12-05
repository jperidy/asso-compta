<script lang="ts">
	import BankStatus from '#lib/components/BankStatus.svelte';
	import TargetFields from '#lib/components/TargetFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { suggestPattern } from '#lib/domain/bank';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const mounted = useMounted();
	let remember = $state(false);

	const incoming = $derived(data.line.amountCents > 0);
	const links = {
		purchase: (key: string) => `/depenses/${key.split(':')[1]}`,
		sale: (key: string) => `/ventes/${key.split(':')[1]}`,
		operation: () => '/operations'
	};
	const href = (key: string) => links[key.split(':')[0] as keyof typeof links](key);
</script>

<PageHeader
	back={[data.back, 'Opérations bancaires']}
	title="Opération du {formatDate(data.line.date)}"
></PageHeader>

<Card>
	<p class="font-medium">{data.line.label}</p>
	<p class="flex flex-wrap items-center gap-3">
		<strong class="text-2xl"><Money cents={data.line.amountCents} /></strong>
		<span class="text-muted">{data.line.account.name}</span>
		<BankStatus line={data.line} />
	</p>
	{#if data.line.matches.length}
		<ul>
			{#each data.line.matches as match (match.id)}
				<li>
					{#if match.purchase}
						<a href="/depenses/{match.purchase.id}">
							{match.purchase.number} - {match.purchase.contact?.name ??
								match.purchase.claimantName} - {match.purchase.label}
						</a>
					{:else if match.salesDocument}
						<a href="/ventes/{match.salesDocument.id}">
							{match.salesDocument.number} - {match.salesDocument.contact.name}
						</a>
					{:else}
						<a href="/operations">Mouvement saisi dans « Recettes et caisse »</a>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
	{#if data.line.archived}
		<p class="text-muted">Opération reprise de l’historique : elle ne se comptabilise pas.</p>
	{:else if !data.open}
		<Confirm
			label="Annuler le traitement"
			explanation="Les paiements marqués par le rapprochement redeviennent « à payer » et les écritures sont contre-passées."
			action="?/undo"
		/>
	{/if}
</Card>

{#if data.open}
	{#if data.available.length}
		<Card
			title="Rapprocher avec une facture ou un mouvement déjà saisi"
			description="À faire en priorité, pour ne pas compter deux fois."
		>
			{#if data.suggestions.length}
				<ul class="flex flex-col gap-2">
					{#each data.suggestions as suggestion (suggestion.key)}
						<li class="border-line flex flex-wrap items-center justify-between gap-3 border-b pb-2">
							<span>
								<a href={href(suggestion.key)}>{suggestion.name}</a>
								<span class="text-muted block text-sm">
									{suggestion.paid ? 'Payée ou saisie le' : 'À régler, datée du'}
									{formatDate(suggestion.date)}
								</span>
							</span>
							<Form action="?/reconcile">
								<input type="hidden" name="key" value={suggestion.key} />
								<Button aria-label="Rapprocher avec {suggestion.name}">Rapprocher</Button>
							</Form>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-muted">Aucun élément du même montant.</p>
			{/if}
			<details>
				<summary class="cursor-pointer font-medium">Regrouper plusieurs éléments</summary>
				<Form action="?/reconcile" class="mt-3 flex flex-col items-start gap-2">
					<fieldset class="flex max-h-80 w-full flex-col gap-2 overflow-y-auto">
						<legend>Leur total doit être égal au montant de l’opération</legend>
						{#each data.available as candidate (candidate.key)}
							<label class="flex gap-2">
								<input type="checkbox" name="key" value={candidate.key} />
								<span>
									{formatDate(candidate.date)} - {candidate.name} -
									<Money cents={candidate.amountCents} />
								</span>
							</label>
						{/each}
					</fieldset>
					<Button>Rapprocher la sélection</Button>
				</Form>
			</details>
		</Card>
	{/if}

	<Card
		title="Classer sans facture"
		description="Pour les recettes, salaires, frais bancaires, emprunts ou virements entre vos comptes. Une écriture comptable est créée."
	>
		<Form action="?/classify">
			<div class="grid gap-3 sm:grid-cols-2">
				<TargetFields categories={data.categories} chart={data.chart} {incoming} index="1" />
			</div>
			<details>
				<summary class="cursor-pointer font-medium">
					Répartir sur plusieurs natures (échéance d’emprunt, par exemple)
				</summary>
				<div class="mt-3 flex flex-col gap-3">
					<Field label="Montant de la nature 1" name="amount1" format="decimal" />
					{#each ['2', '3'] as index (index)}
						<div class="grid gap-3 sm:grid-cols-3">
							<TargetFields
								categories={data.categories}
								chart={data.chart}
								{incoming}
								suffix=" {index}"
							/>
							<Field label="Montant {index}" name="amount{index}" format="decimal" />
						</div>
					{/each}
				</div>
			</details>
			<label class="flex gap-2">
				<input type="checkbox" name="remember" bind:checked={remember} />
				Créer ensuite une règle pour les libellés semblables (vous la verrez avant de l’enregistrer)
			</label>
			{#if !mounted.current || remember}
				<Field label="Texte à reconnaître" name="pattern" value={suggestPattern(data.line.label)} />
			{/if}
			<div><Button>Classer l’opération</Button></div>
		</Form>
	</Card>

	<Confirm
		label="Ignorer l’opération"
		explanation="Aucune écriture : à réserver à ce qui est déjà comptabilisé ailleurs."
		action="?/ignore"
	/>
{/if}

{#if data.lines.length}
	<Card title="Poste de budget">
		<p>
			{data.lines.find((l) => l.id === data.line.budgetLineId)?.name ??
				'Il viendra de la nature choisie.'}
		</p>
		<details>
			<summary class="cursor-pointer font-medium">Changer de poste (exception)</summary>
			<Form action="?/budgetLine" class="flex flex-wrap items-end gap-3">
				<div class="min-w-72">
					<Field
						label="Poste"
						name="budgetLine"
						options={[
							['', 'Sans poste'],
							...data.lines.map((l): [number, string] => [l.id, l.name])
						]}
						value={data.line.budgetLineId ?? ''}
					/>
				</div>
				<div class="pb-1.5"><Button variant="secondary">Enregistrer le poste</Button></div>
			</Form>
		</details>
	</Card>
{/if}
