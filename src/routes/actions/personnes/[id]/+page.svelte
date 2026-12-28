<script lang="ts">
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import MemberFields from '#lib/components/actions/MemberFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const member = $derived(data.member);
	const linked = $derived(member.userId !== null || member.employeeId !== null);
</script>

<PageHeader
	back={[data.back, /\d$/.test(data.back) ? member.name : 'Personnes']}
	title={member.name}
	description={linked
		? 'Le nom vient du compte ou de la fiche de temps : il se change là-bas.'
		: 'Personne sans compte.'}
/>

<Card>
	<Form action="?/save">
		<MemberFields
			values={member}
			contacts={data.contacts}
			{linked}
			hasAccount={member.hasAccount}
		/>
		<FormEnd submit="Enregistrer" back={data.back} />
	</Form>
</Card>

{#if data.accounts.length}
	<Card
		title="Cette personne a maintenant un compte"
		description="Ses actions et son suivi sont réunis sous ce compte. Ce choix ne se défait pas."
	>
		<Form action="?/link">
			<Field
				label="Son compte"
				name="userId"
				options={[
					['', 'Choisir un compte'],
					...data.accounts.map((a): [number, string] => [a.id, a.name])
				]}
			/>
			<div><Button variant="secondary">Relier ce compte</Button></div>
		</Form>
	</Card>
{/if}
