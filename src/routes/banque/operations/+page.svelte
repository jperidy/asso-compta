<script lang="ts">
	import { page } from '$app/state';
	import { fullControl } from '#lib/components/ui/styles';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import BankStatus from '#lib/components/BankStatus.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import Pager from '#lib/components/ui/Pager.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { lineStates } from '#lib/domain/bank';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const batches = $derived(
		[
			{
				action: '?/reconcile',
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

{#if batches.length}
	<Card
		title="Traitement groupé"
		description="Commencez par les rapprochements : les règles ne touchent pas aux opérations qui peuvent régler une facture."
	>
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
		<label class="flex flex-col gap-1">
			<span class="font-medium">Libellé contient</span>
			<input type="search" name="texte" class={fullControl} defaultValue={data.search} />
		</label>
	</FilterForm>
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
				{#if data.proposals[line.id]}
					<span class="text-muted block text-sm">Règle « {data.proposals[line.id]} »</span>
				{/if}
			</td>
		{/snippet}
	</DataTable>
	<Pager pages={data.pages} />
</Card>
