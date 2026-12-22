<script lang="ts">
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { invoiceMethods } from '#lib/domain/labels';

	interface Props {
		payments: {
			id: number;
			date: string;
			method: keyof typeof invoiceMethods;
			amountCents: number;
			reference: string;
			matchId: number | null;
		}[];
		/** Each payment gets its own cancel button, except those made by a bank link */
		cancelable?: boolean;
	}

	let { payments, cancelable = false }: Props = $props();
</script>

{#if payments.length}
	<ul class="divide-line divide-y">
		{#each payments as payment (payment.id)}
			<li class="flex flex-wrap items-center justify-between gap-3 py-2">
				<span>
					{formatDate(payment.date)} - {invoiceMethods[payment.method]} -
					<Money cents={payment.amountCents} />
					{#if payment.reference}<span class="text-muted">({payment.reference})</span>{/if}
				</span>
				{#if cancelable && payment.matchId}
					<span class="text-muted text-sm">Annulé avec le rapprochement bancaire</span>
				{:else if cancelable}
					<Confirm
						action="?/unpay"
						label="Retirer ce paiement"
						context="du {formatDate(payment.date)}, {invoiceMethods[payment.method]}"
						explanation="Le paiement est retiré et son écriture contre-passée ; le reste à payer augmente."
					>
						<input type="hidden" name="payment" value={payment.id} />
					</Confirm>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
