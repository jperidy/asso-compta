<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const money = (cents: number) => (cents ? (cents / 100).toFixed(2).replace('.', ',') : '');
</script>

<PageHeader
	back={[`/temps/paie/${data.id}/${data.month}`, data.title]}
	title="Compléter la fiche"
	description="{data.name}, {data.title.toLowerCase()}. Les heures, absences et heures supplémentaires viennent du calendrier."
/>

<Card>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field label="Prime brute (€)" name="bonus" value={money(data.extras.bonusCents)} />
			<Field
				label="Nature de la prime"
				name="bonusLabel"
				value={data.extras.bonusLabel}
				hint="Par exemple : ancienneté, exceptionnelle."
			/>
			<Field
				label="Acompte déjà versé (€)"
				name="advance"
				value={money(data.extras.advanceCents)}
			/>
			<Field
				label="Frais à rembourser (€)"
				name="expenses"
				value={money(data.extras.expensesCents)}
			/>
			<Field
				label="Titre de transport (€)"
				name="transport"
				value={money(data.extras.transportCents)}
				hint="Ce que la personne a payé ; le cabinet calcule la part remboursée."
			/>
		</div>
		<Field
			label="Observations pour le cabinet"
			name="note"
			multiline
			rows={5}
			value={data.extras.note}
			hint="Avantage en nature, changement de salaire ou d’adresse, saisie… N’indiquez pas le motif médical d’un arrêt."
		/>
		<div><Button>Enregistrer</Button></div>
	</Form>
</Card>
