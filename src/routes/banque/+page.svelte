<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import YearChart from '#lib/components/YearChart.svelte';
	import BalanceChart from '#lib/components/BalanceChart.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));

	const last = $derived(data.accounts.map((a) => a.balanceDate).sort()[0]);
</script>

<PageHeader title="Banque" description="Soldes, relevés et trésorerie.">
	{#if write}<Button href="/banque/importer">Importer un relevé</Button>{/if}
	<Button href="/banque/operations?etat=a-traiter" variant="secondary">
		Opérations à traiter ({data.openCount})
	</Button>
	<Button href="/banque/operations" variant="secondary">Toutes les opérations</Button>
	<Button href="/banque/regles" variant="secondary">Règles de classement</Button>
	<Button href="/banque/encaissements" variant="secondary">Encaissements</Button>
	<Button href="/banque/virements" variant="secondary">Virements entre comptes</Button>
	{#if write && data.accounts.length}
		<Button href="/banque/comptes" variant="secondary">Renommer les comptes</Button>
	{/if}
</PageHeader>

{#if last && last < data.staleBefore}
	<p class="rounded-xl border border-amber-300 bg-amber-50 p-4 font-medium text-amber-900">
		Le dernier relevé date du {formatDate(last)}. Les banques ne donnent souvent accès qu’à 90 jours
		: importez un relevé sans tarder.
	</p>
{/if}
{#if data.accounts.length}
	<div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
		{#each data.accounts as account (account.id)}
			<StatTile
				label={account.name}
				cents={account.balanceCents}
				note="Au {formatDate(account.balanceDate)}, compte {account.accountCode}"
				icon="wallet"
			/>
		{/each}
	</div>
{/if}

{#if data.history.length > 1}
	<Card title="Trésorerie" description="Total des comptes, sur la période connue pour chacun.">
		<BalanceChart points={data.history} />
	</Card>
{/if}

{#if data.history.length && data.history[0]!.date < `${data.history.at(-1)!.date.slice(0, 4)}-01-01`}
	<Card title="Comparaison avec l’année précédente">
		<YearChart points={data.history} />
	</Card>
{/if}
