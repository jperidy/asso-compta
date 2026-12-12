<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const back = $derived(carry(`/exports/cloture?exercice=${data.year.id}`));
</script>

<PageHeader back={[back, 'Clôture']} title="Validation du cabinet · {data.year.label}" />

<Card
	title="Enregistrer la validation"
	description="À noter quand le cabinet a relu les comptes de l’exercice, avant de le clôturer."
>
	<Form>
		<Field
			label="Date de la validation"
			name="reviewedOn"
			type="date"
			value={data.today}
			required
		/>
		<Field label="Validé par" name="reviewer" hint="Le nom du cabinet ou de la personne" required />
		<Field label="Remarque" name="remark" multiline />
		<div class={actions}>
			<Button>Enregistrer la validation</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

<Card title="Validations déjà enregistrées">
	<DataTable
		caption="Validations du cabinet"
		columns={['Date', 'Validé par', 'Remarque']}
		rows={data.reviews}
		empty="Aucune validation enregistrée."
	>
		{#snippet cells(review)}
			<td>{formatDate(review.reviewedOn)}</td>
			<td>{review.reviewer}</td>
			<td>{review.remark}</td>
		{/snippet}
	</DataTable>
</Card>
