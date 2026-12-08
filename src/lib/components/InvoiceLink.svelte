<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';

	interface Props {
		invoice: {
			purchaseId: number | null;
			transactionId: number | null;
			date: string;
			label: string;
			party: string;
			reference: string;
			amountCents: number;
		} | null;
	}

	let { invoice }: Props = $props();
</script>

<fieldset class="flex flex-col gap-1">
	<legend class="font-medium">Facture</legend>
	{#if invoice}
		<input type="hidden" name="purchaseId" value={invoice.purchaseId ?? ''} />
		<input type="hidden" name="transactionId" value={invoice.transactionId ?? ''} />
		<p>
			{invoice.purchaseId ? 'Dépense' : 'Débit bancaire'} du {formatDate(invoice.date)} ·
			{invoice.party || invoice.label} · {formatEuros(invoice.amountCents)}
		</p>
		<label class="flex items-center gap-2">
			<input type="checkbox" name="unlink" value="oui" />
			Retirer cette facture
		</label>
	{:else}
		<p class="text-muted">Aucune facture rattachée.</p>
	{/if}
</fieldset>
