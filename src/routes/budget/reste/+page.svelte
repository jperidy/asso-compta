<script lang="ts">
	import { origin } from '#lib/components/origin';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actions } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { isProductRole } from '#lib/domain/landing';
	import { formatEuros, toDecimalString } from '#lib/domain/money';

	let { data } = $props();

	const sign = $derived(isProductRole(data.row.role) ? 1 : -1);
	const shown = (cents: number) => formatEuros(cents * sign || 0);
	const budget = $derived(`/budget?annee=${data.year}`);
	const back = $derived(origin() ?? budget);
	const backLabel = $derived(
		back.startsWith('/budget/reste-prevu') ? `Reste prévu ${data.year}` : `Budget ${data.year}`
	);
	const { explanation } = $derived(data);
	const cutoffDay = $derived(formatDate(data.asOf).slice(0, 5));
	const adjustment = $derived(data.row.remainingCents - data.row.proposedCents);
</script>

<PageHeader
	title="Reste prévu : {data.row.name}"
	description="Ce qui doit encore être comptabilisé d’ici le 31 décembre {data.year}."
	back={[back, backLabel]}
/>

<Card title="Comment le reste proposé est calculé">
	<dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
		<dt>Réalisé au {formatDate(data.asOf)}</dt>
		<dd class="text-right tabular-nums">{shown(data.row.actualCents)}</dd>
		<dt class="font-semibold">Reste proposé par l’application</dt>
		<dd class="text-right font-semibold tabular-nums">{shown(data.row.proposedCents)}</dd>
	</dl>

	{#if explanation.basis === 'history'}
		<p>
			L’application rejoue les années passées : tout ce qui a été comptabilisé après le {cutoffDay},
			écritures de fin d’année comprises (un report de charge payée d’avance, par exemple). Une
			année récente compte plus qu’une ancienne : 5, 3 puis 2 parts.
		</p>
		<DataTable
			caption="Opérations des années passées après le {cutoffDay}"
			columns={['Année', 'Date', 'Libellé', 'Montant', 'Retenu']}
			rows={explanation.shares}
			empty="Les années passées n’ont rien comptabilisé sur ce poste après le {cutoffDay}."
		>
			{#snippet cells(share)}
				<th scope="row" class="text-left font-medium">{share.year}</th>
				<td>{formatDate(share.date)}</td>
				<td>
					{share.label || share.accountCode} <span class="text-muted">({share.accountCode})</span>
				</td>
				<td class="text-right"><Money cents={share.amountCents * sign || 0} /></td>
				<td class="text-right"><Money cents={share.shareCents * sign || 0} /></td>
			{/snippet}
		</DataTable>
		<p class="text-muted text-sm">
			Chaque ligne compte pour sa part (colonne « Retenu ») : la somme de ces parts, {shown(
				explanation.expectedCents
			)}, est l’estimation de ce poste.
		</p>
	{:else if explanation.basis === 'typed'}
		<p>
			Ce poste est comptabilisé en une fois, en fin d’année. L’application prend le montant prévu
			pour l’année et retire ce qui est déjà comptabilisé : {shown(explanation.expectedCents)}.
		</p>
	{:else if explanation.basis === 'budget'}
		<p>
			Aucune année passée n’a de dates détaillées : l’application prend le budget de l’année ({data
				.row.budgetCents === null
				? 'non saisi'
				: shown(data.row.budgetCents)}) moins le réalisé, sans jamais descendre en dessous de ce qui
			est déjà comptabilisé : {shown(explanation.expectedCents)}.
		</p>
	{:else}
		<p>
			Ni historique daté ni budget : rien ne permet d’estimer ce poste, l’application propose 0.
		</p>
	{/if}

	{#if explanation.ahead.length}
		<h3 class="font-semibold">Écritures déjà passées, datées après le {formatDate(data.asOf)}</h3>
		<DataTable
			caption="Écritures déjà passées, datées après aujourd’hui"
			columns={['Date', 'Libellé', 'Montant']}
			rows={explanation.ahead}
		>
			{#snippet cells(entry)}
				<th scope="row" class="text-left font-medium">{formatDate(entry.date)}</th>
				<td>{entry.label || entry.accountCode}</td>
				<td class="text-right"><Money cents={entry.amountCents * sign || 0} /></td>
			{/snippet}
		</DataTable>
		<p class="text-muted text-sm">
			{#if explanation.aheadKept}
				Elles dépassent l’estimation : l’application retient leur total.
			{:else}
				L’estimation ci-dessus les dépasse : elle est retenue.
			{/if}
		</p>
	{/if}
</Card>

<Card title="Votre reste prévu">
	{#if data.row.corrected}
		<p>
			Vous avez corrigé le calcul : {adjustment * sign >= 0 ? '+' : '−'}{formatEuros(
				Math.abs(adjustment)
			)} par rapport au proposé.
			{#if data.row.note}<span class="text-muted">Motif : {data.row.note}</span>{/if}
		</p>
	{/if}
	<Form>
		<Field
			label="Reste prévu retenu (€)"
			name="amount"
			format="signed"
			value={toDecimalString(data.row.remainingCents * sign || 0)}
			hint="Mettez 0 si plus rien n’est attendu. Ce qui sera comptabilisé ensuite sera déduit de ce montant."
		/>
		<Field
			label="Motif de la correction (facultatif)"
			name="note"
			multiline
			maxlength={1000}
			value={data.row.note}
			hint="Par exemple : assurance payée en juin pour toute l’année, rien à prévoir."
		/>
		<div class={actions}>
			<Button>Valider</Button>
			{#if data.row.corrected}
				<Button variant="secondary" name="proposed" value="1">Reprendre le calcul proposé</Button>
			{/if}
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
