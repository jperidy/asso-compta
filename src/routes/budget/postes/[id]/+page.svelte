<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { forecastMethods } from '#lib/domain/budget';
	import { roles } from '#lib/domain/statement';

	let { data } = $props();
	const line = $derived(data.line);
	const back = $derived(`/budget/detail${data.year ? `?annee=${data.year}` : ''}`);
</script>

<PageHeader
	back={[back, 'Détail du budget']}
	title={line ? `Modifier le poste ${line.name}` : 'Ajouter un poste'}
/>

<Card>
	{#key line?.id}
		<Form>
			<input type="hidden" name="year" value={data.year ?? ''} />
			<div class="grid gap-3 sm:grid-cols-2">
				<Field
					label="Nom du poste"
					name="name"
					placeholder="Ex. Carburant"
					value={line?.name}
					required
				/>
				<Field
					label="Groupe"
					name="section"
					placeholder="Ex. Charges d’exploitation"
					value={line?.section}
				/>
				<Field
					label="Place dans le compte de résultat"
					name="role"
					options={Object.entries(roles)}
					value={line?.role ?? 'EXTERNAL_COST'}
				/>
				<Field
					label="Prévision de fin d’année"
					name="method"
					options={Object.entries(forecastMethods)}
					value={line?.method ?? 'REPLAY'}
				/>
			</div>
			<div class={actions}>
				<Button>Enregistrer le poste</Button>
				<Button href={back} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{/key}
</Card>
