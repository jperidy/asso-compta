<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import LoanForm from '#lib/components/LoanForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	let { data } = $props();
</script>

<PageHeader back={['/emprunts', 'Emprunts']} title="Ajouter un emprunt" />

<Card description="Vous saisirez ensuite le tableau d’amortissement donné par le prêteur.">
	<Form>
		<LoanForm contacts={data.contacts} />
		<div class={actions}>
			<Button>Enregistrer l’emprunt</Button>
			<Button href="/emprunts" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
