<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { roles } from '#lib/domain/labels';

	let { data } = $props();
</script>

<PageHeader title="Utilisateurs">
	<Button href="/reglages/utilisateurs/inviter">Inviter une personne</Button>
</PageHeader>

<Card>
	<DataTable
		caption="Comptes existants"
		columns={['Personne', 'Profil', 'État', 'Action']}
		rows={data.users}
	>
		{#snippet cells(user)}
			<td>
				<strong>{user.name}</strong>
				<span class="text-muted block text-sm break-all">{user.email}</span>
			</td>
			<td>{roles[user.role]}</td>
			<td>
				{#if user.pending}<Badge tone="warning" text="Invitation en attente" />
				{:else if user.active}<Badge tone="good" text="Actif" />
				{:else}<Badge text="Désactivé" />{/if}
			</td>
			<td>
				<a href="/reglages/utilisateurs/{user.id}">
					Modifier<span class="sr-only"> : {user.name}</span>
				</a>
			</td>
		{/snippet}
	</DataTable>
</Card>
