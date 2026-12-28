<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import ContractFields from '#lib/components/worktime/ContractFields.svelte';
	import EmployeeFields from '#lib/components/worktime/EmployeeFields.svelte';

	let { data, form } = $props();
</script>

<PageHeader back={['/temps/personnes', 'Personnes']} title="Ajouter une personne avec un contrat" />

<Card>
	<Form>
		{#if form?.message}<p role="alert" class="text-red-800">{form.message}</p>{/if}
		<EmployeeFields accounts={data.accounts.map((a) => ({ id: a.id, name: a.name }))} />
		<h2 class="text-lg font-semibold">Contrat</h2>
		<ContractFields />
		<div><Button>Ajouter à l’équipe</Button></div>
	</Form>
</Card>
