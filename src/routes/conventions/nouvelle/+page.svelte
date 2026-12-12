<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import AgreementForm from '#lib/components/AgreementForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/conventions', 'Conventions']}
	title="Ajouter une convention"
	description="Les documents, l’échéancier et les opérations bancaires s’ajoutent ensuite, depuis la fiche."
/>

<Card>
	<Form>
		<AgreementForm contacts={data.contacts} />
		<div class={actions}>
			<Button>Enregistrer la convention</Button>
			<Button href="/conventions" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
