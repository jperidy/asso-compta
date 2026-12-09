<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { today } from '#lib/domain/dates';
</script>

<PageHeader back={['/caisse', 'Caisse']} title="Mouvement entre la caisse et la banque" />

<Card>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field label="Date" name="date" type="date" max={today()} value={today()} required />
			<Field label="Montant (€)" name="amount" format="decimal" required />
			<Field
				label="Libellé"
				name="label"
				placeholder="Ex. Dépôt à la banque, retrait de monnaie"
				value="Dépôt d’espèces"
				required
			/>
			<Field
				label="Sens"
				name="direction"
				options={[
					['deposit', 'De la caisse vers la banque'],
					['withdrawal', 'De la banque vers la caisse']
				]}
			/>
		</div>
		<div class="flex flex-wrap gap-2">
			<Button>Enregistrer le mouvement</Button>
			<Button href="/operations" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
