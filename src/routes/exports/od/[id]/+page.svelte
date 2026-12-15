<script lang="ts">
	import { isAdmin } from '#lib/domain/permissions';
	import Attachments from '#lib/components/Attachments.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const entry = $derived(data.entry);
	const admin = $derived(isAdmin(data.user));
</script>

<PageHeader title={entry.label} back={['/exports/od', 'Opérations diverses']} />

<Card title="Écriture {entry.fiscalYear.label}-{entry.number}">
	<p>
		Le {formatDate(entry.date)}, pièce {entry.pieceRef}.
		{#if entry.extourne}
			Extournée le {formatDate(entry.extourne.date)}.
		{/if}
		{#if entry.cancelled}<strong>Annulée.</strong>{/if}
	</p>
	<DataTable
		caption="Lignes de l’écriture"
		columns={['Compte', 'Libellé du compte', 'Débit', 'Crédit']}
		rows={entry.lines}
	>
		{#snippet cells(line)}
			<td class="tabular-nums">{line.accountCode}</td>
			<td>{line.accountLabel}</td>
			<td class="text-right">
				{#if line.debitCents}<Money cents={line.debitCents} />{/if}
			</td>
			<td class="text-right">
				{#if line.creditCents}<Money cents={line.creditCents} />{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>

<Card title="Justificatifs">
	<Attachments attachments={entry.attachments} readonly />
	{#if admin}
		<div>
			<Button href="/exports/od/{entry.id}/justificatifs" variant="secondary">
				Ajouter un justificatif
			</Button>
		</div>
	{/if}
</Card>

{#if admin && !entry.cancelled}
	<Confirm
		action="?/cancel"
		label="Annuler l’écriture"
		explanation="Une écriture inverse est passée, l’extourne éventuelle est annulée aussi. Rien n’est effacé."
	/>
{/if}
