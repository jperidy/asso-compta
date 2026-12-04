<script lang="ts">
	import { formatDate, addDays, isIsoDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';
	import { formatQuantity, lineTotal, totals } from '#lib/domain/sales';
	import { activityDetails, documentConditions, type Mentions } from '#lib/domain/sales-text';

	export interface Issuer extends Mentions {
		name: string;
		address: string;
		zipCode: string;
		city: string;
		email: string;
		phone: string;
		siret: string;
		logoUrl: string;
		quoteValidityDays: number;
		paymentDelayDays: number;
	}

	export interface Recipient {
		name: string;
		attention?: string;
		address?: string;
		zipCode?: string;
		city?: string;
	}

	interface Props {
		kind: 'QUOTE' | 'INVOICE';
		issuer: Issuer;
		client: Recipient;
		values: Record<string, string>;
		lines: {
			designation: string;
			unit: string;
			quantityHundredths: number;
			unitPriceCents: number;
		}[];
		discountBasisPoints: number;
	}

	let { kind, issuer, client, values, lines, discountBasisPoints }: Props = $props();

	const issued = $derived(isIsoDate(values.issueDate ?? '') ? values.issueDate! : '');
	const due = $derived(
		values.dueDate ||
			(issued &&
				addDays(issued, kind === 'QUOTE' ? issuer.quoteValidityDays : issuer.paymentDelayDays))
	);
	const document = $derived({
		kind,
		dueDate: due,
		notes: values.notes ?? '',
		activityStart: values.activityStart ?? '',
		activityEnd: values.activityEnd ?? '',
		location: values.location ?? '',
		participants: Number(values.participants) || null,
		minParticipants: Number(values.minParticipants) || null
	});
	const sum = $derived(totals(lines, discountBasisPoints));
</script>

<div
	class="shadow-card border-line flex flex-col gap-4 rounded-lg border bg-white p-5 text-xs leading-normal"
>
	<div class="flex justify-between gap-4">
		<div>
			{#if issuer.logoUrl}<img src={issuer.logoUrl} alt="" class="mb-2 max-h-14 max-w-32" />{/if}
			<p class="text-sm font-bold">{issuer.name}</p>
			<p>{issuer.address}</p>
			<p>{issuer.zipCode} {issuer.city}</p>
			<p>{issuer.phone}</p>
			<p>{issuer.email}</p>
		</div>
		<div class="text-right">
			<p class="text-lg font-bold">{kind === 'QUOTE' ? 'Devis' : 'Facture'}</p>
			<p>{issued ? `Date : ${formatDate(issued)}` : ''}</p>
		</div>
	</div>
	<div class="self-end text-right">
		<p class="font-bold">{client.name || 'Client à choisir'}</p>
		{#if client.attention}<p>À l’attention de {client.attention}</p>{/if}
		<p>{client.address}</p>
		<p>{client.zipCode} {client.city}</p>
	</div>
	<div>
		<p class="font-bold">Objet : {values.subject}</p>
		{#each activityDetails(document) as detail (detail)}<p>{detail}</p>{/each}
	</div>
	<table class="w-full">
		<caption class="sr-only">Lignes du document</caption>
		<thead>
			<tr class="border-b border-slate-400 text-left">
				<th scope="col" class="py-1">Désignation</th>
				<th scope="col">Quantité</th>
				<th scope="col" class="text-right">Prix</th>
				<th scope="col" class="text-right">Montant</th>
			</tr>
		</thead>
		<tbody>
			{#each lines as line, index (index)}
				<tr class="border-line border-b">
					<td class="py-1">{line.designation}</td>
					<td>{formatQuantity(line.quantityHundredths, line.unit)}</td>
					<td class="text-right">{formatEuros(line.unitPriceCents)}</td>
					<td class="text-right">{formatEuros(lineTotal(line))}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<div class="text-right">
		{#if sum.discountCents}
			<p>Sous-total {formatEuros(sum.subtotalCents)}</p>
			<p>Remise {formatEuros(-sum.discountCents)}</p>
		{/if}
		<p class="text-sm font-bold">Total {formatEuros(sum.totalCents)}</p>
	</div>
	<div class="flex flex-col gap-1 whitespace-pre-line">
		{#each documentConditions(document, issuer) as condition (condition)}<p>{condition}</p>{/each}
	</div>
</div>
