<script lang="ts">
	import { minimumPrice, priceCheck } from '#lib/domain/costing';
	import { formatEuros, toDecimalString } from '#lib/domain/money';

	interface Props {
		price: ReturnType<typeof minimumPrice>;
		/** Without the amount of the quote, only the cost breakdown is shown */
		totals?: { subtotalCents: number; totalCents: number } | null;
		participants?: number | null;
		minParticipants?: number | null;
	}

	let { price, totals = null, participants = null, minParticipants = null }: Props = $props();

	const check = $derived(totals ? priceCheck(price, totals, participants ?? 0) : null);

	const messages = {
		unknown: 'Indiquez les moyens mobilisés pour connaître le prix minimum.',
		loss: 'Le montant ne couvre même pas les coûts.',
		low: 'Le montant couvre les coûts mais pas la marge.',
		ok: 'Le montant couvre les coûts et la marge.'
	};
	const colours = {
		unknown: 'border-slate-300 bg-slate-50',
		loss: 'border-red-300 bg-red-50 text-red-900',
		low: 'border-amber-300 bg-amber-50 text-amber-950',
		ok: 'border-green-300 bg-green-50 text-green-900'
	};
</script>

{#if price.minimumCents > 0}
	<dl class="border-line grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 rounded-xl border p-4">
		<dt>Personnel</dt>
		<dd class="text-right">{formatEuros(price.staffCents)}</dd>
		<dt>Usure du matériel</dt>
		<dd class="text-right">{formatEuros(price.equipmentCents)}</dd>
		<dt>Frais et sous-traitance</dt>
		<dd class="text-right">
			{formatEuros(price.directCents - price.staffCents - price.equipmentCents)}
		</dd>
		<dt>Frais de structure</dt>
		<dd class="text-right">{formatEuros(price.overheadCents)}</dd>
		<dt>Marge</dt>
		<dd class="text-right">{formatEuros(price.marginCents)}</dd>
		<dt class="font-semibold">Prix minimum</dt>
		<dd class="text-right font-semibold">{formatEuros(price.minimumCents)}</dd>
	</dl>
{/if}

{#if check && totals}
	<div class="rounded-xl border p-4 {colours[check.level]}" role="status">
		<p class="font-semibold">{messages[check.level]}</p>
		{#if check.level !== 'unknown'}
			<p>
				Montant {formatEuros(totals.totalCents)} · Coût de revient {formatEuros(price.costCents)} · Prix
				minimum <strong>{formatEuros(price.minimumCents)}</strong> · Remise maximale
				{toDecimalString(check.maxDiscountBasisPoints)} %
			</p>
			{#if check.requiredParticipants}
				<p>
					Participants nécessaires : {check.requiredParticipants}.
					{#if !minParticipants}
						Indiquez un effectif minimum garanti.
					{:else if minParticipants < check.requiredParticipants}
						L’effectif minimum garanti ({minParticipants}) est trop bas.
					{/if}
				</p>
			{/if}
		{/if}
	</div>
{/if}
