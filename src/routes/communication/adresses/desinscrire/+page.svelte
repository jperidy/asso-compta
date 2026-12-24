<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader back={['/communication/adresses', 'Adresses']} title="Enregistrer une désinscription" />
<Card
	description="Pour une demande reçue par téléphone, en personne ou par réponse à un message. La personne ne recevra plus aucun courriel de masse."
>
	<Form>
		<Field label="Adresse e-mail" name="email" type="email" required />
		<Field
			label="Comment l’a-t-elle demandé ?"
			name="reason"
			required
			hint="Par exemple : demandé par téléphone le 12 mars."
		/>
		<div class={actions}>
			<Button>Enregistrer la désinscription</Button>
			<Button variant="secondary" href="/communication/adresses">Annuler</Button>
		</div>
	</Form>
</Card>
