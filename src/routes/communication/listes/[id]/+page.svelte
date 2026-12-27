<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const list = $derived(data.list);
	const missing = $derived(list.members.filter((m) => !m.email).length);
</script>

<PageHeader
	back={['/communication/listes', 'Listes de diffusion']}
	title={list.name}
	description="{list.members.length} membre{list.members.length > 1 ? 's' : ''}{missing
		? `, dont ${missing} sans adresse e-mail`
		: ''}"
>
	{#if access.write}
		{#if list.members.length}
			<Form action="?/write" class="contents" guarded={false}>
				<Button>Écrire à cette liste</Button>
			</Form>
		{/if}
		<Button
			variant={list.members.length ? 'secondary' : 'primary'}
			href="/communication/listes/{list.id}/ajouter"
		>
			Ajouter des membres
		</Button>
		<Button variant="secondary" href="/communication/listes/{list.id}/modifier">
			Renommer ou supprimer
		</Button>
	{/if}
</PageHeader>

<Card>
	<DataTable
		caption="Membres de la liste"
		columns={['Nom', 'Adresse e-mail', 'Action']}
		rows={list.members}
		empty="Personne dans cette liste pour le moment."
	>
		{#snippet cells(member)}
			<td>{member.name || member.email}</td>
			<td class="break-all">
				{#if member.email}{member.email}{:else}<Badge
						tone="warning"
						text="Sans adresse : ne reçoit rien"
					/>{/if}
			</td>
			<td>
				{#if access.write}
					<Form action="?/remove" class="contents" guarded={false}>
						<input type="hidden" name="id" value={member.id} />
						<Button variant="secondary" aria-label="Retirer {member.name || member.email}">
							Retirer
						</Button>
					</Form>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
