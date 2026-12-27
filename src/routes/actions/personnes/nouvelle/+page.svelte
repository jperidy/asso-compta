<script lang="ts">
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import MemberFields from '#lib/components/actions/MemberFields.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const values = { name: '', email: '', personId: null, hidden: false, summary: true };
</script>

<PageHeader
	back={['/actions/personnes', 'Personnes']}
	title="Ajouter une personne"
	description="Une personne sans compte, par exemple bénévole. Le responsable de l’événement, ou la direction, notera l’avancement à sa place."
/>

<Card>
	<Form>
		<MemberFields {values} contacts={data.contacts} />
		<FormEnd submit="Ajouter" back="/actions/personnes" />
	</Form>
</Card>
