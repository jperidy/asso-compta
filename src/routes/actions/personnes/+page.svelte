<script lang="ts">
	import Person from '#lib/components/actions/Person.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const kind = (person: (typeof data.people)[number]) =>
		person.director
			? 'Direction'
			: person.employeeId
				? 'Salarié·e'
				: person.hasAccount
					? 'Avec un compte'
					: 'Sans compte';
</script>

<PageHeader
	back={backLink(['/actions/pilotage', 'Pilotage'])}
	title="Personnes"
	description="Celles à qui on confie des actions. Les salarié·es et les comptes qui suivent les actions arrivent tout seuls ; ajoutez les bénévoles qui n’ont pas de compte."
>
	<Button href="/actions/personnes/nouvelle">Ajouter une personne</Button>
</PageHeader>

<Card>
	<DataTable
		caption="Personnes à qui confier des actions"
		columns={[
			'Personne',
			'Situation',
			'Adresse e-mail',
			'Résumé de la semaine',
			'Actions en cours'
		]}
		rows={data.people}
	>
		{#snippet cells(person)}
			<td>
				<a href="/actions/personnes/{person.id}" class="font-medium"><Person {person} /></a>
			</td>
			<td>
				{kind(person)}
				{#if !person.available}<Badge text="N’est plus proposé·e" />{/if}
			</td>
			<td class="break-all">{person.email || 'Aucune'}</td>
			<td>
				{!person.email
					? 'Pas d’adresse'
					: person.summary
						? data.configured
							? 'Reçu'
							: 'Quand l’envoi d’e-mails sera réglé'
						: 'Non reçu'}
			</td>
			<td>{person.open}</td>
		{/snippet}
	</DataTable>
</Card>
