<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { canWrite } from '#lib/domain/permissions';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/operations', 'Autres recettes']}
	title="Dons et reçus fiscaux"
	description="Les dons et le mécénat enregistrés comme recettes. Le reçu se génère ici au modèle officiel, ou bien on garde le numéro et le fichier d’un reçu établi ailleurs."
/>

<Card>
	<DataTable
		caption="Dons"
		columns={['Date', 'Libellé', 'Montant', 'Reçu', 'Action']}
		rows={data.gifts}
		empty="Aucun don enregistré."
	>
		{#snippet cells(gift)}
			<td>{formatDate(gift.date)}</td>
			<td>{gift.label}</td>
			<td class="text-right"><Money cents={gift.amountCents} /></td>
			<td>
				{#if gift.receipt}
					<Badge tone="good" text="Reçu n° {gift.receipt.number}" />
					{#each gift.receipt.attachments as file (file.id)}
						<a class="block text-sm" href="/pieces/{file.id}">{file.fileName}</a>
					{/each}
				{:else}
					<Badge tone="warning" text="Sans reçu" />
				{/if}
			</td>
			<td>
				{#if gift.receipt?.donorName}
					<Button href="/operations/recus/{gift.operationId}/pdf" variant="secondary">
						Télécharger le PDF<span class="sr-only"> : {gift.label}</span>
					</Button>
				{/if}
				{#if write && gift.individual}
					<Button href="/operations/recus/{gift.operationId}/generer" variant="secondary">
						{gift.receipt?.donorName ? 'Modifier les informations du reçu' : 'Générer le reçu'}<span
							class="sr-only"
						>
							: {gift.label}
						</span>
					</Button>
				{/if}
				{#if write}
					<Button href="/operations/recus/{gift.operationId}" variant="secondary">
						{gift.receipt ? 'Modifier' : 'Enregistrer'} le reçu<span class="sr-only">
							: {gift.label}
						</span>
					</Button>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
