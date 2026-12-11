<script lang="ts">
	import LoanForm from '#lib/components/LoanForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader back={['/emprunts', 'Emprunts']} title="Ajouter un emprunt" />

<Card description="Vous saisirez ensuite le tableau d’amortissement donné par le prêteur.">
	<Form>
		<LoanForm />
		<div class="flex flex-wrap gap-2">
			<Button>Enregistrer l’emprunt</Button>
			<Button href="/emprunts" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
