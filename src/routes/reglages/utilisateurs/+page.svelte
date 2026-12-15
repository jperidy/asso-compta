<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { platformApps } from '#lib/domain/apps';
	import { levels, parseAccess } from '#lib/domain/permissions';

	let { data } = $props();
</script>

<PageHeader title="Utilisateurs">
	<Button href="/reglages/utilisateurs/inviter">Inviter une personne</Button>
</PageHeader>

<Card>
	<DataTable
		caption="Comptes existants"
		columns={['Personne', 'Accès', 'État', 'Action']}
		rows={data.users}
	>
		{#snippet cells(user)}
			<td>
				<strong>{user.name}</strong>
				<span class="text-muted block text-sm break-all">{user.email}</span>
			</td>
			<td>
				{#each platformApps.flatMap((app) => {
					const level = parseAccess(user.access)[app.id];
					return level ? [{ app, level }] : [];
				}) as { app, level } (app.id)}
					<span class="block text-sm">
						{app.label} : <span class="text-muted">{levels[level]}</span>
					</span>
				{:else}
					<span class="text-muted text-sm">Aucune application</span>
				{/each}
			</td>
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
