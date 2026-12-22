<script lang="ts">
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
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
			lines?: {
				position: number;
				label: string;
				category: string;
				isAsset: boolean;
				amountCents: number;
			}[];
			chosenLine?: number | null;
		} | null;
		/** Lines can be picked to take their amount: only when a value is being created */
		pick?: boolean;
	}

	let { invoice, pick = false }: Props = $props();

	const lineHref = (position: number | null) => {
		const params = new SvelteURLSearchParams(page.url.search);
		if (position) params.set('ligne', String(position));
		else params.delete('ligne');
		return `?${params}`;
	};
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
		{#if invoice.lines?.length}
			<div class="flex flex-col gap-1">
				<p class="text-muted text-sm">
					Cette facture est découpée en {invoice.lines.length} lignes. Une valeur d’inventaire reprend
					les lignes d’immobilisation ; les autres lignes sont des charges, à rattacher depuis la dépense.
				</p>
				<ul class="divide-line divide-y text-sm">
					{#each invoice.lines as line (line.position)}
						<li class="flex flex-wrap items-baseline justify-between gap-2 py-1">
							<span>
								{line.label || 'Ligne ' + line.position}
								<span class="text-muted block text-xs">
									{line.category}{line.isAsset ? ' (immobilisation)' : ''}
								</span>
							</span>
							<span>
								{formatEuros(line.amountCents)}
								{#if pick}
									{#if invoice.chosenLine === line.position}
										<strong class="ml-2">Montant repris</strong>
									{:else}
										<a class="ml-2" href={lineHref(line.position)}>Reprendre ce montant</a>
									{/if}
								{/if}
							</span>
						</li>
					{/each}
				</ul>
				{#if pick && invoice.chosenLine}
					<a href={lineHref(null)}>Reprendre le montant des immobilisations</a>
				{/if}
			</div>
		{/if}
		<label class="flex items-center gap-2">
			<input type="checkbox" name="unlink" value="oui" />
			Retirer cette facture
		</label>
	{:else}
		<p class="text-muted">Aucune facture rattachée.</p>
	{/if}
</fieldset>
