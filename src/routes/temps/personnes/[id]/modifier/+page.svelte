<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import EmployeeFields from '#lib/components/worktime/EmployeeFields.svelte';

	let { data, form } = $props();
</script>

<PageHeader
	back={[`/temps/personnes/${data.employee.id}`, data.employee.name]}
	title="Modifier la fiche"
/>

<Card>
	<Form>
		{#if form?.message}<p role="alert" class="text-red-800">{form.message}</p>{/if}
		<EmployeeFields accounts={data.accounts} employee={data.employee} />
		<div><Button>Enregistrer la fiche</Button></div>
	</Form>
</Card>
