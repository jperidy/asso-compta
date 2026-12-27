<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(access.write);
	const book = $derived(data.book);
	const kinds = {
		invoice: 'Facture encaissée',
		expense: 'Dépense payée',
		income: 'Recette sans facture',
		deposit: 'Versement en banque',
		withdrawal: 'Retrait de la banque',
		pendingIn: 'Reçu, à rattacher',
		pendingOut: 'Versé, à rattacher',
		count: 'Comptage',
		other: 'Autre mouvement'
	} as const;

	function link(m: (typeof book.movements)[number]) {
		if (m.sourceType === 'PURCHASE') return `/depenses/${m.sourceId}`;
		if (m.sourceType === 'SALE') return `/ventes/${m.sourceId}`;
		if (m.sourceType === 'CASHCOUNT') return `/caisse/comptage/${m.sourceId}`;
		if (m.sourceType === 'OPERATION') return `/operations/${m.sourceId}`;
		if (m.sourceType === 'BANK') return `/banque/operations/${m.sourceId}`;
		return undefined;
	}
	const toJustify = $derived(book.counts.filter((c) => c.needsNote));
</script>

<PageHeader
	title="Espèces et chèques"
	description="Les espèces de l’association : ce qui est entré, sorti, versé en banque, et ce qui est compté."
>
	{#if write}
		<Button href="/caisse/entree">Espèces reçues</Button>
		<Button href="/caisse/sortie" variant="secondary">Espèces versées</Button>
		<Button href="/operations/mouvement" variant="secondary">Versement ou retrait en banque</Button>
	{/if}
	<Button href="/caisse/cheques" variant="secondary">Chèques en main</Button>
	<Button href="/caisse/controles" variant="secondary">Contrôles</Button>
</PageHeader>

<Card title="Dans la caisse">
	<p class="text-3xl font-semibold"><Money cents={book.balanceCents} /></p>
	<p class="text-muted text-sm">
		Calculé à partir des mouvements ci-dessous. Après un comptage, l’écart avec ce montant est
		enregistré à part.
	</p>
	{#if book.counts[0]}
		<p>
			Dernier comptage le {formatDate(book.counts[0].date)} :
			<Money cents={book.counts[0].countedCents} />
			{#if book.counts[0].gapCents}
				(écart de <Money cents={book.counts[0].gapCents} />)
			{:else}
				(aucun écart)
			{/if}
		</p>
	{/if}
</Card>

{#if toJustify.length}
	<Card title="Écarts de caisse à justifier">
		<ul class="divide-line divide-y">
			{#each toJustify as count (count.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{formatDate(count.date)} - écart de <Money cents={count.gapCents} />
					</span>
					{#if write}
						<a href="/caisse/comptage/{count.id}">Justifier cet écart</a>
					{/if}
				</li>
			{/each}
		</ul>
	</Card>
{/if}

{#if book.cashLike.length}
	<Card
		title="Opérations bancaires qui ressemblent à des espèces"
		description="Un dépôt à l’automate, un retrait… Ouvrez l’opération et choisissez la catégorie « Caisse : versement ou retrait d’espèces » ; cochez « Créer ensuite une règle » pour que les suivantes (par exemple « VERST DEPOT AUTOMATE ») soient reconnues seules."
	>
		<ul class="divide-line divide-y">
			{#each book.cashLike as line (line.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>{formatDate(line.date)} - {line.label} - <Money cents={line.amountCents} /></span>
					{#if write}
						{#if line.moves.length}
							<a href="/operations/mouvement">
								Déjà saisi à la main : rapprocher<span class="sr-only"> {line.label}</span>
							</a>
						{:else}
							<a href="/banque/operations/{line.id}">
								Identifier<span class="sr-only"> : {line.label}</span>
							</a>
						{/if}
					{/if}
				</li>
			{/each}
		</ul>
	</Card>
{/if}

{#if book.pending.length}
	<Card
		title="Espèces à rattacher"
		description="Des espèces dont on ne sait pas encore à quoi elles correspondent : rattachez-les à une facture ou à une dépense quand vous la connaissez."
	>
		<ul class="divide-line divide-y">
			{#each book.pending as m (m.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{formatDate(m.date)} - {m.label} - <Money cents={m.cents} />
					</span>
					{#if write}
						<a href="/caisse/{m.sourceId}/rattacher">
							Rattacher<span class="sr-only"> : {m.label}</span>
						</a>
					{/if}
				</li>
			{/each}
		</ul>
	</Card>
{/if}

<Card title="Mouvements">
	<p><a href="/caisse/export">Télécharger le livre de caisse (CSV)</a></p>
	<DataTable
		caption="Mouvements de caisse, du plus récent au plus ancien"
		columns={['Date', 'Libellé', 'Nature', 'Entrée ou sortie', 'Solde']}
		rows={book.movements}
		empty="Aucun mouvement de caisse."
	>
		{#snippet cells(m)}
			<td>{formatDate(m.date)}</td>
			<td>
				{#if link(m)}<a href={link(m)}>{m.label}</a>{:else}{m.label}{/if}
			</td>
			<td><Badge tone="neutral" text={kinds[m.kind]} /></td>
			<td class="text-right"><Money cents={m.cents} /></td>
			<td class="text-right"><Money cents={m.balanceCents} /></td>
		{/snippet}
	</DataTable>
</Card>
