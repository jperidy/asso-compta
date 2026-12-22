<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import ContactFields from '#lib/components/ContactFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { paymentMethods } from '#lib/domain/labels';

	let { data } = $props();
</script>

<PageHeader back={['/operations/cotisations', 'Cotisations']} title="Enregistrer une cotisation" />

<Card>
	<Form>
		<ContactFields contacts={data.contacts} noun="Adhérent" />
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Début de la période"
				name="periodStart"
				type="date"
				value={data.defaults.start}
				required
			/>
			<Field
				label="Fin de la période"
				name="periodEnd"
				type="date"
				value={data.defaults.end}
				required
			/>
			<Field
				label="Date d’encaissement"
				name="paymentDate"
				type="date"
				max={data.today}
				value={data.series.date}
				required
			/>
			<Field label="Montant (€)" name="amount" format="decimal" required />
			<Field
				label="Moyen de paiement"
				name="method"
				options={Object.entries(paymentMethods)}
				value={data.series.method}
			/>
		</div>
		<div class={actions}>
			<Button>Enregistrer la cotisation</Button>
			<Button variant="secondary" name="again" value="1">
				Enregistrer et en ajouter une autre
			</Button>
			<Button href="/operations/cotisations" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
