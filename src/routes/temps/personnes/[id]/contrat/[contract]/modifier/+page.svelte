<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import ContractFields from '#lib/components/worktime/ContractFields.svelte';

	let { data, form } = $props();
</script>

<PageHeader
	back={[`/temps/personnes/${data.employee.id}`, data.employee.name]}
	title="Modifier le contrat"
/>

<Card>
	<Form>
		{#if form?.message}<p role="alert" class="text-red-800">{form.message}</p>{/if}
		<ContractFields contract={data.contract} />
		<div><Button>Enregistrer le contrat</Button></div>
	</Form>
</Card>
