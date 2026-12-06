<script lang="ts">
	import YearChart from '#lib/components/YearChart.svelte';
	import BalanceChart from '#lib/components/BalanceChart.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data, form } = $props();

	const last = $derived(data.accounts.map((a) => a.balanceDate).sort()[0]);
</script>

<PageHeader title="Banque" description="Soldes, relevés et trésorerie.">
	<Button href="/banque/operations?etat=a-traiter">Opérations à traiter ({data.openCount})</Button>
	<Button href="/banque/operations" variant="secondary">Toutes les opérations</Button>
	<Button href="/banque/regles" variant="secondary">Règles de classement</Button>
	<Button href="/banque/encaissements" variant="secondary">Encaissements</Button>
</PageHeader>

{#if last && last < data.staleBefore}
	<p class="rounded-xl border border-amber-300 bg-amber-50 p-4 font-medium text-amber-900">
		Le dernier relevé date du {formatDate(last)}. Les banques ne donnent souvent accès qu’à 90 jours
		: importez un relevé sans tarder.
	</p>
{/if}
{#if form?.warnings?.length}
	<ul class="rounded-xl border border-amber-300 bg-amber-50 p-4 font-medium text-amber-900">
		{#each form.warnings as warning (warning)}<li>{warning}</li>{/each}
	</ul>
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

<Card title="Importer un relevé">
	<Form action="?/import" upload class="flex flex-col items-start gap-3">
		<div class="w-full">
			<FileDrop
				label="Relevé bancaire"
				name="files"
				accept=".ofx"
				hint="Format OFX, téléchargé depuis le site de la banque. Les opérations déjà importées sont ignorées."
				required
			/>
		</div>
		<Button>Importer le relevé</Button>
	</Form>
	<p class="text-muted text-sm">
		L’import ne crée aucune écriture comptable : elles viennent ensuite, opération par opération.
	</p>
</Card>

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

{#if data.accounts.length}
	<Card>
		<details>
			<summary class="cursor-pointer font-medium">Renommer les comptes</summary>
			{#each data.accounts as account (account.id)}
				<Form action="?/rename" class="flex flex-wrap items-end gap-3">
					<input type="hidden" name="account" value={account.id} />
					<div class="min-w-64">
						<Field
							label="Compte …{account.number.slice(-4)}"
							name="name"
							value={account.name}
							required
						/>
					</div>
					<div class="pb-1.5">
						<Button variant="secondary" aria-label="Renommer le compte …{account.number.slice(-4)}">
							Renommer
						</Button>
					</div>
				</Form>
			{/each}
		</details>
	</Card>
{/if}
