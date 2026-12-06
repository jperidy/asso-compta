<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate, today } from '#lib/domain/dates';
	import { paymentMethods } from '#lib/domain/labels';

	let { data } = $props();
	const write = $derived(data.user?.role !== 'VIEWER');
</script>

<PageHeader title="Recettes et caisse" />

{#if write}
	<Card title="Recette sans facture (subvention, don, cotisation, vente au comptoir…)">
		<Form action="?/income">
			<div class="grid gap-4 sm:grid-cols-2">
				<Field
					label="Date d’encaissement"
					name="date"
					type="date"
					max={today()}
					value={today()}
					required
				/>
				<Field label="Montant (€)" name="amount" format="decimal" required />
				<Field label="Libellé" name="label" required />
				<Field
					label="Catégorie"
					name="categoryId"
					options={data.categories.map((c): [number, string] => [c.id, c.label])}
				/>
				<Field label="Moyen de paiement" name="method" options={Object.entries(paymentMethods)} />
			</div>
			<Button>Enregistrer la recette</Button>
		</Form>
	</Card>
	<Card title="Mouvement entre la caisse et la banque">
		<Form action="?/transfer">
			<div class="grid gap-4 sm:grid-cols-2">
				<Field label="Date" name="date" type="date" max={today()} value={today()} required />
				<Field label="Montant (€)" name="amount" format="decimal" required />
				<Field label="Libellé" name="label" value="Dépôt d’espèces" required />
				<Field
					label="Sens"
					name="direction"
					options={[
						['deposit', 'De la caisse vers la banque'],
						['withdrawal', 'De la banque vers la caisse']
					]}
				/>
			</div>
			<Button>Enregistrer le mouvement</Button>
		</Form>
	</Card>
{/if}

<Card title="Dernières opérations">
	<FilterForm>
		<SearchField
			label="Rechercher"
			placeholder="Mot du libellé, ex. cotisation"
			value={data.search}
		/>
	</FilterForm>
	<DataTable
		caption="Recettes et mouvements"
		columns={['Date', 'Libellé', 'Montant', 'Action']}
		rows={data.operations}
		empty="Aucune opération ne correspond."
	>
		{#snippet cells(entry)}
			<td>{formatDate(entry.date)}</td>
			<td>{entry.label}</td>
			<td class="text-right">
				<Money cents={entry.lines.reduce((sum, line) => sum + line.debitCents, 0)} />
			</td>
			<td>
				{#if entry.reversedBy}
					Annulée
				{:else if write}
					<Confirm
						action="?/cancel"
						label="Annuler"
						context={entry.label}
						explanation="L’écriture est contre-passée."
					>
						<input type="hidden" name="operation" value={entry.sourceId} />
					</Confirm>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
