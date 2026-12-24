<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader back={['/communication/audiences', 'Audiences']} title="Nouveau groupe" />
<Card>
	<Form>
		<Field label="Nom du groupe" name="name" required hint="Par exemple : Bureau, Bénévoles." />
		<div class={actions}>
			<Button>Créer</Button>
			<Button variant="secondary" href="/communication/audiences">Annuler</Button>
		</div>
	</Form>
</Card>
