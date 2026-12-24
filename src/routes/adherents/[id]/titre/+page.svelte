<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={[`/adherents/${data.person.id}`, data.person.name]} title="Ajouter un titre" />
<Card
	description="Une cotisation ou une licence payée en dehors d’OuiRésa (au guichet, par exemple)."
>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Nature"
				name="nature"
				options={[
					['MEMBERSHIP', 'Cotisation'],
					['LICENCE', 'Licence'],
					['OTHER', 'Autre']
				]}
				value="MEMBERSHIP"
			/>
			<Field label="Année du titre" name="year" type="number" value={data.year} required />
			<Field
				label="Catégorie (pour une cotisation)"
				name="category"
				options={[
					['', 'Aucune'],
					['ANNUAL', 'Adhérent navigant à l’année'],
					['SEASONAL', 'Adhérent navigant saisonnier']
				]}
				value=""
				hint="À choisir pour une cotisation : rien n’est deviné."
			/>
			<Field
				label="Libellé"
				name="sourceTitle"
				hint="Facultatif, par exemple « Carte membre 2027 »."
			/>
			<Field label="Date d’achat" name="purchasedAt" type="date" />
			<Field label="Montant (€)" name="amount" inputmode="decimal" value="0" />
		</div>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button variant="secondary" href="/adherents/{data.person.id}">Annuler</Button>
		</div>
	</Form>
</Card>
