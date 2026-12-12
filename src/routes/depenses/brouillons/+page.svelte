<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { canWrite } from '#lib/domain/permissions';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/depenses', 'Dépenses']}
	title="Dépenses à compléter"
	description="Des pièces gardées de côté. Un brouillon ne compte pas dans les comptes tant qu’il n’est pas complété."
/>

<Card>
	<DataTable
		caption="Brouillons de dépenses"
		columns={['Objet', 'Fournisseur', 'Montant', 'Fichiers', 'Étape', 'Action']}
		rows={data.drafts}
		empty="Aucun brouillon."
	>
		{#snippet cells(draft)}
			<td class="font-medium">{draft.label}</td>
			<td>{draft.supplier}</td>
			<td>
				{#if draft.amountCents}<Money cents={draft.amountCents} />{/if}
			</td>
			<td>{draft.attachments.length}</td>
			<td>
				{#if draft.status === 'SUBMITTED'}
					<Badge tone="info" text="À approuver" />
				{:else if draft.status === 'REFUSED'}
					<Badge tone="bad" text="Refusée" />
					<span class="block text-sm">{draft.refusalReason}</span>
				{:else}
					<Badge text="Brouillon" />
				{/if}
				<span class="block text-sm">
					Saisi le {formatDate(draft.createdAt.toISOString().slice(0, 10))}
				</span>
			</td>
			<td>
				{#if write}
					<div class={actions}>
						{#if draft.status === 'SUBMITTED'}
							<Button href="/depenses/nouvelle?brouillon={draft.id}" variant="secondary">
								Approuver<span class="sr-only"> : {draft.label}</span>
							</Button>
							<Button href="/depenses/brouillons/{draft.id}/refuser" variant="secondary">
								Refuser<span class="sr-only"> : {draft.label}</span>
							</Button>
						{:else}
							<Button href="/depenses/nouvelle?brouillon={draft.id}" variant="secondary">
								Compléter<span class="sr-only"> : {draft.label}</span>
							</Button>
							<Form action="?/submit">
								<input type="hidden" name="draftId" value={draft.id} />
								<Button variant="secondary">
									Soumettre<span class="sr-only"> : {draft.label}</span>
								</Button>
							</Form>
						{/if}
					</div>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
