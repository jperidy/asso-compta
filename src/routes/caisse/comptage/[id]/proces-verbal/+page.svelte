<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const count = $derived(data.count);
</script>

<div class="print:hidden">
	<PageHeader
		back={[`/caisse/comptage/${count.id}`, 'Comptage']}
		title="Procès-verbal d’arrêté de caisse"
	>
		<Button type="button" onclick={() => window.print()}>Imprimer</Button>
	</PageHeader>
</div>

<article class="flex max-w-2xl flex-col gap-4 bg-white p-6 print:p-0">
	<h2 class="text-2xl font-semibold">{data.organization}</h2>
	<h3 class="text-xl">Arrêté de caisse du {formatDate(count.date)}</h3>
	<table class="w-full">
		<caption class="sr-only">Montants de l’arrêté de caisse</caption>
		<tbody>
			<tr>
				<th scope="row" class="py-1 text-left font-normal">Montant selon les écritures</th>
				<td class="text-right"><Money cents={count.expectedCents} /></td>
			</tr>
			<tr>
				<th scope="row" class="py-1 text-left font-normal">Montant compté</th>
				<td class="text-right"><Money cents={count.countedCents} /></td>
			</tr>
			<tr>
				<th scope="row" class="py-1 text-left font-semibold">Écart</th>
				<td class="text-right font-semibold"><Money cents={count.gapCents} /></td>
			</tr>
		</tbody>
	</table>
	{#if count.cancelledAt}<p>Ce comptage a été annulé.</p>{/if}
	<p class="whitespace-pre-line">
		Explication de l’écart : {count.note || 'non précisée'}
	</p>
	<div class="mt-8 grid grid-cols-2 gap-8">
		<p>Compté par (nom et signature) :</p>
		<p>Vérifié par (nom et signature) :</p>
	</div>
</article>
