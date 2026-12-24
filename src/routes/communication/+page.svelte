<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { campaignState } from '#lib/domain/mail-labels';

	let { data } = $props();
</script>

<PageHeader title="Envois">
	{#if access.write}
		<Form action="?/create" class="contents"><Button>Nouveau message</Button></Form>
	{/if}
</PageHeader>

<Card>
	<DataTable
		caption="Messages"
		columns={['Message', 'Auteur', 'État', 'Envoyé']}
		rows={data.campaigns}
		empty="Aucun message pour le moment."
	>
		{#snippet cells(c)}
			<td><a href="/communication/{c.id}">{c.subject || 'Sans objet'}</a></td>
			<td>{c.author.name}</td>
			<td><Badge tone={campaignState(c.state).tone} text={campaignState(c.state).label} /></td>
			<td>
				{#if c.state === 'DRAFT'}—{:else}{c.sentCount} / {c._count.recipients}{#if c.startedAt}, le {formatDate(
							c.startedAt.toISOString().slice(0, 10)
						)}{/if}{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
