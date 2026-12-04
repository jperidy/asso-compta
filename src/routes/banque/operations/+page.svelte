<script lang="ts">
	import BankStatus from '#lib/components/BankStatus.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { lineStates } from '#lib/domain/bank';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const proposalCount = $derived(Object.keys(data.proposals).length);
</script>

<PageHeader title="Opérations bancaires">
	<Button href="/banque" variant="secondary">Retour à la banque</Button>
</PageHeader>

{#if data.obviousCount || proposalCount}
	<Card
		title="Traitement groupé"
		description="Commencez par les rapprochements : les règles ne touchent pas aux opérations qui peuvent régler une facture."
	>
		<div class="flex flex-wrap gap-3">
			{#if data.obviousCount}
				<Form action="?/reconcile">
					<Button>Accepter les rapprochements évidents ({data.obviousCount})</Button>
				</Form>
			{/if}
			{#if proposalCount}
				<Form action="?/rules">
					<Button variant="secondary">Appliquer les règles ({proposalCount})</Button>
				</Form>
			{/if}
		</div>
	</Card>
{/if}

<Card>
	<form method="GET" class="flex flex-wrap items-end gap-3">
		<label class="flex flex-col gap-1">
			<span class="font-medium">Compte</span>
			<select name="compte" class="control">
				<option value="">Tous</option>
				{#each data.accounts as account (account.id)}
					<option value={account.id} selected={account.id === data.accountId}>
						{account.name}
					</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span class="font-medium">État</span>
			<select name="etat" class="control">
				<option value="">Tous</option>
				{#each Object.entries(lineStates) as [value, label] (value)}
					<option {value} selected={value === data.state}>{label}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span class="font-medium">Libellé contient</span>
			<input type="search" name="texte" class="control" value={data.search} />
		</label>
		<button class="button">Filtrer</button>
	</form>
	<DataTable
		caption="Liste des opérations bancaires"
		columns={['Date', 'Libellé', 'Compte', 'Montant', 'État']}
		rows={data.lines}
		empty="Aucune opération ne correspond."
	>
		{#snippet cells(line)}
			<td>{formatDate(line.date)}</td>
			<td><a href="/banque/operations/{line.id}">{line.label}</a></td>
			<td>{line.account.name}</td>
			<td class="text-right"><Money cents={line.amountCents} /></td>
			<td>
				<BankStatus {line} />
				{#if data.proposals[line.id]}
					<span class="text-muted block text-sm">Règle « {data.proposals[line.id]} »</span>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
