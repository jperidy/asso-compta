<script lang="ts">
	import { isAdmin } from '#lib/domain/permissions';
	import { fullControl } from '#lib/components/ui/styles';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const admin = $derived(isAdmin(data.user));
	const formats = [
		['fec', 'Fichier des écritures (FEC)'],
		['journal', 'Journal (CSV)'],
		['grand-livre', 'Grand livre (CSV)'],
		['balance', 'Balance (CSV)'],
		['resultat', 'Résultat provisoire (CSV)'],
		['inventaire', 'Inventaire des immobilisations (Excel)']
	];
</script>

<PageHeader title="Comptabilité" />

{#if !data.year}
	<Card>
		<p>
			Aucune écriture pour le moment. L’exercice comptable s’ouvre tout seul à la première dépense,
			facture validée ou recette saisie. Les devis ne produisent pas d’écriture.
		</p>
		<p><a href="/exports/od">Saisir une opération diverse</a></p>
	</Card>
{:else}
	<Card>
		<FilterForm>
			<label class="flex flex-col gap-1">
				<span class="font-medium">Exercice</span>
				<select name="exercice" class={fullControl}>
					{#each data.years as year (year.id)}
						<option value={year.id} selected={year.id === data.year.id}>
							{year.label}{year.closed ? ' (clôturé)' : ''}
						</option>
					{/each}
				</select>
			</label>
		</FilterForm>
		<p>Du {formatDate(data.year.startDate)} au {formatDate(data.year.endDate)}</p>
	</Card>

	<Card title="Envoyer au cabinet comptable">
		<p>
			L’archive contient tous les fichiers, l’inventaire des immobilisations (Excel) et les
			justificatifs, numérotés comme les écritures.
		</p>
		{#if data.freshness}
			<p role="status">
				Dernier export le {formatDate(data.freshness.at.toISOString().slice(0, 10))}
				{data.freshness.by ? `par ${data.freshness.by}` : ''} :
				{data.freshness.entriesSince === 0
					? 'rien n’a changé depuis.'
					: `${data.freshness.entriesSince} écriture(s) saisie(s) depuis, à renvoyer.`}
			</p>
		{:else}
			<p>Aucun export de cet exercice n’a encore été envoyé.</p>
		{/if}
		<div>
			<Button href="/exports/telecharger?exercice={data.year.id}&format=archive" download>
				Télécharger l’archive complète
			</Button>
		</div>
		<ul class="flex flex-wrap gap-3">
			{#each formats as [format, label] (format)}
				<li>
					<a href="/exports/telecharger?exercice={data.year.id}&format={format}" download>
						{label}
					</a>
				</li>
			{/each}
		</ul>
	</Card>

	<Card title="Résultat provisoire">
		<p>
			Calculé sur les seules écritures saisies : les relevés repris comme historique n’en créent
			aucune, ce résultat peut donc être très incomplet. Pour suivre l’année, voyez le
			<a href="/budget">budget</a>.
		</p>
		<dl class="grid grid-cols-3 gap-3">
			<div>
				<dt>Produits</dt>
				<dd class="text-xl font-bold"><Money cents={data.statement.incomeCents} /></dd>
			</div>
			<div>
				<dt>Charges</dt>
				<dd class="text-xl font-bold"><Money cents={data.statement.expenseCents} /></dd>
			</div>
			<div>
				<dt>Résultat</dt>
				<dd class="text-xl font-bold"><Money cents={data.statement.resultCents} /></dd>
			</div>
		</dl>
		<DataTable
			caption="Charges et produits par compte"
			columns={['Compte', 'Libellé', 'Montant']}
			rows={[...data.statement.income, ...data.statement.expenses]}
		>
			{#snippet cells(row)}
				<td>{row.accountCode}</td>
				<td>{row.accountLabel}</td>
				<td class="text-right"><Money cents={row.amountCents} /></td>
			{/snippet}
		</DataTable>
	</Card>

	<Card title="Dernières lignes d’écritures">
		<DataTable
			caption="Journal"
			columns={['N°', 'Date', 'Journal', 'Compte', 'Libellé', 'Débit', 'Crédit']}
			rows={data.entries}
		>
			{#snippet cells(row)}
				<td>{row.number}</td>
				<td>{formatDate(row.date)}</td>
				<td>{row.journal}</td>
				<td>{row.accountCode}</td>
				<td>{row.label}</td>
				<td class="text-right">
					{#if row.debitCents}<Money cents={row.debitCents} />{/if}
				</td>
				<td class="text-right">
					{#if row.creditCents}<Money cents={row.creditCents} />{/if}
				</td>
			{/snippet}
		</DataTable>
	</Card>

	<Card title="Opérations diverses">
		<p>
			Les écritures saisies à la main : régularisations de fin d’année, affectation du résultat,
			corrections.
		</p>
		<div>
			<Button href="/exports/od" variant="secondary">Voir les écritures diverses</Button>
		</div>
	</Card>

	{#if admin}
		<Card title="Régularisations de clôture">
			<p>Produits constatés d’avance et bons cadeaux non utilisés, avant la clôture.</p>
			<Button href="/exports/regularisations?exercice={data.year.id}" variant="secondary">
				Préparer les régularisations
			</Button>
		</Card>
		<Card title="Par axe d’analyse">
			<p>Recettes et dépenses de l’exercice par activité, projet ou site.</p>
			<Button href="/exports/axe?exercice={data.year.id}" variant="secondary">
				Voir le résultat par axe
			</Button>
		</Card>
		<Card title="Intérêts courus des emprunts">
			<p>Les intérêts gagnés par les prêteurs et pas encore payés en fin d’exercice.</p>
			<Button href="/exports/interets-courus?exercice={data.year.id}" variant="secondary">
				Préparer les intérêts courus
			</Button>
		</Card>
		<Card title="Amortissements">
			<p>La dotation de l’exercice, d’après les valeurs de l’inventaire.</p>
			<Button href="/exports/amortissements?exercice={data.year.id}" variant="secondary">
				Préparer les dotations
			</Button>
		</Card>
		<Card title="Subventions d’investissement">
			<p>La part des aides reçues pour le matériel, reprise en produit chaque année.</p>
			<Button href="/exports/subventions?exercice={data.year.id}" variant="secondary">
				Préparer la reprise
			</Button>
		</Card>
		<Card title="Clôture">
			<p>
				{#if data.year.closed}
					Cet exercice est clôturé : il ne se rouvre pas, ses corrections se font au premier jour de
					l’exercice ouvert.
				{:else}
					Une clôture est définitive : l’exercice n’accepte plus d’écritures et le report à nouveau
					ouvre le suivant.
				{/if}
			</p>
			{#if !data.year.closed}
				<Button href="/exports/cloture?exercice={data.year.id}" variant="secondary">
					Préparer la clôture
				</Button>
			{/if}
		</Card>
	{/if}
{/if}
