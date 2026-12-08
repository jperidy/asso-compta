<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();
	const attaching = $derived(Boolean(data.target));

	const choose = (invoice: (typeof data.results)[number]) =>
		`/inventaire/valeurs/nouvelle?${new URLSearchParams({
			...(data.equipmentId ? { fiche: String(data.equipmentId) } : {}),
			...(invoice.purchaseId
				? { depense: String(invoice.purchaseId) }
				: { operation: String(invoice.transactionId) })
		})}`;
</script>

<PageHeader
	back={[data.back, data.equipmentId ? 'La fiche' : 'Valeurs']}
	title="Chercher une facture"
	description={data.target
		? `Pour « ${data.target.label} »${data.target.amountCents ? ` (${formatEuros(data.target.amountCents)}, les montants identiques en premier)` : ''}.`
		: 'La facture choisie remplit une nouvelle valeur.'}
/>

<FilterForm submit="Chercher">
	<input type="hidden" name="pour" value={data.pour} />
	<input type="hidden" name="retour" value={data.retour ?? ''} />
	<div class="min-w-64 flex-1">
		<Field
			label="Fournisseur, mot du libellé ou montant"
			name="q"
			type="search"
			value={data.query}
		/>
	</div>
	<label class="flex flex-col gap-1">
		<span class="font-medium">Année</span>
		<select name="annee" class={fullControl}>
			<option value="">Toutes les années</option>
			{#each data.years as year (year)}
				<option value={year} selected={year === data.year}>{year}</option>
			{/each}
		</select>
	</label>
</FilterForm>

<Card
	description="Les dépenses enregistrées et, pour les achats qui n’en ont pas, les débits bancaires de tous les relevés importés."
>
	<p role="status">
		{data.count} résultat(s){data.count > data.results.length
			? `, les ${data.results.length} premiers affichés : précisez la recherche`
			: ''}.
	</p>
	<DataTable
		caption="Factures trouvées"
		columns={['Date', 'Libellé', 'Montant', 'Choix']}
		rows={data.results}
		empty="Rien ne correspond. Essayez un seul mot, ou le montant."
	>
		{#snippet cells(invoice)}
			<td class="whitespace-nowrap">{formatDate(invoice.date)}</td>
			<td>
				{invoice.party ? `${invoice.party} · ` : ''}{invoice.label}
				<span class="text-muted block text-sm">
					{invoice.purchaseId ? `Dépense ${invoice.reference}` : 'Débit bancaire'}
				</span>
				{#if invoice.usedBy.length}
					<span class="block text-sm font-medium">
						Déjà rattachée à : {invoice.usedBy.slice(0, 3).join(', ')}{invoice.usedBy.length > 3
							? '…'
							: ''}
					</span>
				{/if}
			</td>
			<td class="text-right"><Money cents={invoice.amountCents} /></td>
			<td>
				{#if attaching}
					<Form action="?/link">
						<input type="hidden" name="pour" value={data.pour} />
						<input type="hidden" name="retour" value={data.retour ?? ''} />
						<input type="hidden" name="purchaseId" value={invoice.purchaseId ?? ''} />
						<input type="hidden" name="transactionId" value={invoice.transactionId ?? ''} />
						<Button variant="secondary">
							Rattacher<span class="sr-only"> : {invoice.label} du {formatDate(invoice.date)}</span>
						</Button>
					</Form>
				{:else}
					<a href={choose(invoice)}>
						Choisir<span class="sr-only"> : {invoice.label} du {formatDate(invoice.date)}</span>
					</a>
				{/if}
			</td>
		{/snippet}
	</DataTable>
	<p class="text-muted text-sm">
		Facture papier introuvable ici ? Ajoutez-la en photo ou en PDF aux documents de la fiche.
	</p>
</Card>
