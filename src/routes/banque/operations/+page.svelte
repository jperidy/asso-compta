<script lang="ts">
	import { page } from '$app/state';
	import { fullControl } from '#lib/components/ui/styles';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import BankStatus from '#lib/components/BankStatus.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import Pager from '#lib/components/ui/Pager.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { lineStateHelp, lineStates } from '#lib/domain/bank';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const hintLabels = {
		exact: 'Proposition de rapprochement',
		near: 'Proposition à vérifier (écart de quelques centimes)',
		group: 'Paiement groupé possible'
	} as const;
	const batches = $derived(
		[
			{
				action: data.threshold ? `?/reconcile&seuil=${data.threshold}` : '?/reconcile',
				label: 'Accepter les rapprochements évidents',
				variant: 'primary' as const,
				lines: data.obvious
			},
			{
				action: '?/rules',
				label: 'Appliquer les règles',
				variant: 'secondary' as const,
				lines: data.ruled
			}
		].filter((batch) => batch.lines.length)
	);
</script>

<PageHeader back={['/banque', 'Banque']} title="Opérations bancaires"></PageHeader>

{#if batches.length || data.threshold}
	<Card
		title="Traitement groupé"
		description="Commencez par les rapprochements : les règles ne touchent pas aux opérations qui peuvent régler une facture."
	>
		<form method="get" class="flex flex-wrap items-end gap-2 text-sm">
			<label>
				Sûreté minimale des propositions
				<select name="seuil" class={fullControl} value={String(data.threshold ?? '')}>
					<option value="">Évidentes seulement (montant exact, nom ou référence retrouvés)</option>
					<option value="130">Score 130 : très probables</option>
					<option value="100">Score 100 : probables</option>
					<option value="80">Score 80 : plausibles, à relire</option>
				</select>
			</label>
			<Button variant="secondary">Appliquer</Button>
		</form>
		{#each batches as batch (batch.action)}
			<details>
				<summary class="cursor-pointer font-medium">
					Voir les {batch.lines.length} opération(s) : {batch.label.toLowerCase()}
				</summary>
				<ul class="divide-line mt-2 max-h-80 divide-y overflow-y-auto text-sm">
					{#each batch.lines as line (line.id)}
						<li class="flex flex-wrap justify-between gap-2 py-1">
							<span>{formatDate(line.date)} - {line.label} → {line.target}</span>
							<Money cents={line.amountCents} />
						</li>
					{/each}
				</ul>
			</details>
			<Form action={batch.action}>
				<Button variant={batch.variant}>{batch.label} ({batch.lines.length})</Button>
			</Form>
		{/each}
	</Card>
{/if}

{#if data.paymentsToLink || data.paymentsToChoose}
	<Card
		title="Encaissements de ventes à rapprocher"
		description="{data.paymentsToLink} opération(s) peuvent être rapprochées des paiements des ventes importées{data.paymentsToChoose
			? `, ${data.paymentsToChoose} demandent un choix`
			: ''}. Vérifiez la liste avant de valider."
	>
		<a href="/banque/encaissements">Voir les rapprochements proposés</a>
	</Card>
{/if}

{#if data.toCheck.length}
	<Card
		title="Propositions de rapprochement à vérifier"
		description="Ces opérations peuvent régler une facture, mais pas assez sûrement pour un traitement groupé : montant à quelques centimes près, plusieurs factures à la fois, ou plusieurs candidats. Ouvrez l’opération pour choisir."
	>
		<ul class="divide-line divide-y text-sm">
			{#each data.toCheck as line (line.id)}
				{@const hint = data.hints[line.id]!}
				<li class="flex flex-wrap justify-between gap-2 py-1">
					<span>
						<a href="/banque/operations/{line.id}">{formatDate(line.date)} - {line.label}</a>
						<span class="text-muted block">{hintLabels[hint.kind]} : {hint.text}</span>
					</span>
					<Money cents={line.amountCents} />
				</li>
			{/each}
		</ul>
	</Card>
{/if}

<Card>
	<FilterForm>
		<label class="flex flex-col gap-1">
			<span class="font-medium">Compte</span>
			<select name="compte" class={fullControl}>
				<option value="">Tous</option>
				{#each data.accounts as account (account.id)}
					<option value={account.id} selected={account.id === data.accountId}>
						{account.name}
					</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span class="font-medium">Année</span>
			<select name="annee" class={fullControl}>
				<option value="">Toutes</option>
				{#each data.years as year (year)}
					<option selected={year === data.year}>{year}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span class="font-medium">État</span>
			<select name="etat" class={fullControl}>
				<option value="">Tous</option>
				{#each Object.entries(lineStates) as [value, label] (value)}
					<option {value} selected={value === data.state}>{label}</option>
				{/each}
			</select>
		</label>
		<SearchField
			label="Libellé contient"
			name="texte"
			placeholder="Mot du libellé, ex. loyer"
			value={data.search}
		/>
	</FilterForm>
	<details class="my-2">
		<summary class="cursor-pointer">Que veulent dire ces états ?</summary>
		<dl class="mt-2 grid gap-1">
			{#each Object.entries(lineStates) as [value, label] (value)}
				<div>
					<dt class="inline font-medium">{label} :</dt>
					<dd class="inline">{lineStateHelp[value as keyof typeof lineStates]}</dd>
				</div>
			{/each}
		</dl>
	</details>
	<p>
		<a href="/banque/operations/export{page.url.search}" download data-sveltekit-reload>
			Exporter ces opérations avec leur classement (CSV, {data.pages.total} lignes)
		</a>
	</p>
	<DataTable
		caption="Liste des opérations bancaires"
		columns={['Date', 'Montant', 'Libellé', 'Compte', 'État']}
		rows={data.pages.items}
		empty="Aucune opération ne correspond."
	>
		{#snippet cells(line)}
			<td>{formatDate(line.date)}</td>
			<td class="text-right whitespace-nowrap"><Money cents={line.amountCents} /></td>
			<td class="min-w-48"><a href="/banque/operations/{line.id}">{line.label}</a></td>
			<td>{line.account.name}</td>
			<td>
				<BankStatus {line} />
				{#if data.hints[line.id]}
					{@const hint = data.hints[line.id]!}
					<span class="mt-1 block">
						<Badge tone="info" text={hint.kind === 'group' ? 'Paiement groupé ?' : 'Proposition'} />
					</span>
					<a href="/banque/operations/{line.id}" class="block text-sm">
						{hintLabels[hint.kind]} : {hint.text}
					</a>
				{/if}
				{#if data.proposals[line.id]}
					<span class="text-muted block text-sm">Règle « {data.proposals[line.id]} »</span>
				{/if}
			</td>
		{/snippet}
	</DataTable>
	<Pager pages={data.pages} />
</Card>
