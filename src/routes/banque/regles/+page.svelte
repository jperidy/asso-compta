<script lang="ts">
	import AccountList from '#lib/components/AccountList.svelte';
	import TargetFields from '#lib/components/TargetFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	title="Règles de classement"
	description="Si le libellé d’une opération contient le texte, la nature est proposée. Rien n’est appliqué sans votre accord."
>
	<Button href="/banque/operations?etat=a-traiter" variant="secondary">Opérations à traiter</Button>
</PageHeader>

<Card title="Ajouter ou modifier une règle">
	<AccountList chart={data.chart} />
	<Form action="?/save">
		<div class="grid gap-3 sm:grid-cols-3">
			<Field
				label="Texte contenu dans le libellé"
				name="pattern"
				hint="Sans tenir compte des majuscules ni des accents."
				required
			/>
			<TargetFields categories={data.categories} />
			<Field
				label="Poste de budget"
				name="budgetLine"
				options={[['', 'Aucun'], ...data.lines.map((l): [number, string] => [l.id, l.name])]}
			/>
		</div>
		<div><Button>Enregistrer la règle</Button></div>
	</Form>
</Card>

<Card>
	<DataTable
		caption="Règles de classement"
		columns={['Texte', 'Nature comptable', 'Poste de budget', 'Action']}
		rows={data.rules}
		empty="Aucune règle pour le moment."
	>
		{#snippet cells(rule)}
			<td>{rule.pattern}</td>
			<td>{rule.category?.label ?? (rule.accountCode ? `Compte ${rule.accountCode}` : '-')}</td>
			<td>{rule.budgetLine?.name ?? '-'}</td>
			<td>
				<Form action="?/remove">
					<input type="hidden" name="rule" value={rule.id} />
					<Button variant="danger" aria-label="Supprimer la règle {rule.pattern}">Supprimer</Button>
				</Form>
			</td>
		{/snippet}
	</DataTable>
</Card>
