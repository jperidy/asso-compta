<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { today } from '#lib/domain/dates';
	import { paymentMethods } from '#lib/domain/labels';

	let { data } = $props();
</script>

<PageHeader
	back={['/operations', 'Autres recettes']}
	title="Recette sans facture"
	description="Subvention, don, cotisation, vente au comptoir…"
/>

<Card>
	<p class="text-muted">
		Une cotisation se saisit plutôt dans <a href="/operations/cotisations/nouvelle">Cotisations</a> :
		elle garde la période et l’adhérent, et alimente la liste des adhérents à jour.
	</p>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Date d’encaissement"
				name="date"
				type="date"
				max={today()}
				value={data.series.date}
				required
			/>
			<Field label="Montant (€)" name="amount" format="decimal" required />
			<Field
				label="Libellé"
				name="label"
				placeholder="Ex. Cotisation, don, vente à la buvette"
				required
			/>
			<Field
				label="Catégorie"
				name="categoryId"
				options={data.categories.map((c): [number, string] => [c.id, c.label])}
			/>
			<Field
				label="Moyen de paiement"
				name="method"
				options={Object.entries(paymentMethods)}
				value={data.series.method}
			/>
		</div>
		<div class={actions}>
			<Button>Enregistrer la recette</Button>
			<Button variant="secondary" name="again" value="1">
				Enregistrer et en ajouter une autre
			</Button>
			<Button href="/operations" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
