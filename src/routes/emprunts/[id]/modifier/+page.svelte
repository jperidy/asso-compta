<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import LoanForm from '#lib/components/LoanForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const loan = $derived(data.loan);
	const back = $derived(carry(`/emprunts/${loan.id}`));
</script>

<PageHeader back={[back, loan.label]} title="Modifier l’emprunt" />

<Card>
	<Form action="?/save">
		{#key loan.id}<LoanForm {loan} contacts={data.contacts} />{/key}
		<div class={actions}>
			<Button>Enregistrer les modifications</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
	<p>
		<a href={carry(`/emprunts/${loan.id}/supprimer`)}>Supprimer l’emprunt…</a>
	</p>
</Card>
