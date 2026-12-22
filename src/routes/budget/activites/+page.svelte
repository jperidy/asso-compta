<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();
</script>

<PageHeader
	title="Regroupements de ventes {data.year}"
	description="Les ventes du budget sont présentées par activité : une activité réunit des comptes de ventes."
	back={[`/budget?annee=${data.year}`, 'Budget']}
>
	{#if data.accounts.length}
		<Button href="/budget/activites/comptes?annee={data.year}" variant="secondary">
			Regrouper les comptes
		</Button>
	{/if}
	{#if data.activities.length}
		<Button href="/budget/activites/budget?annee={data.year}">Saisir le budget {data.year}</Button>
	{/if}
</PageHeader>

{#if !data.accounts.length}
	<Card>
		<p>
			Aucun compte de ventes n’est encore utilisé. Les activités se définiront après les premières
			ventes, ou après la <a href="/budget/historique">reprise d’une année passée</a>.
		</p>
	</Card>
{:else}
	<Card title="Regroupements de ventes">
		{#if data.activities.length}
			<table class="w-full max-w-2xl">
				<caption class="sr-only">Regroupements de ventes et budget {data.year}</caption>
				<thead>
					<tr class="border-line border-b">
						<th scope="col" class="text-left">Regroupement</th>
						<th scope="col" class="text-right">Comptes</th>
						<th scope="col" class="text-right">Budget {data.year}</th>
					</tr>
				</thead>
				<tbody>
					{#each data.activities as activity (activity.name)}
						<tr class="border-line border-b">
							<th scope="row" class="py-2 text-left font-normal">{activity.name}</th>
							<td class="text-right tabular-nums">{activity.accounts}</td>
							<td class="text-right tabular-nums">
								{activity.budgetCents === null ? '—' : formatEuros(activity.budgetCents)}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{:else}
			<p>Aucune activité : chaque compte de ventes a sa propre ligne dans le budget.</p>
		{/if}
	</Card>

	<Card title="Comptes de ventes">
		<table class="w-full max-w-3xl">
			<caption class="sr-only">Comptes de ventes et leur activité</caption>
			<thead>
				<tr class="border-line border-b">
					<th scope="col" class="text-left">Compte</th>
					<th scope="col" class="text-left">Regroupement</th>
				</tr>
			</thead>
			<tbody>
				{#each data.accounts as account (account.code)}
					<tr class="border-line border-b">
						<th scope="row" class="py-2 pr-2 text-left font-normal">
							{account.code} · {account.label}
						</th>
						<td>{account.activity || '—'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</Card>
{/if}
