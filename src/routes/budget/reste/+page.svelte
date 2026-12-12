<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actions, field, fullControl } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { isProductRole } from '#lib/domain/landing';
	import { formatEuros, toDecimalString } from '#lib/domain/money';

	let { data } = $props();

	const sign = $derived(isProductRole(data.row.role) ? 1 : -1);
	const back = $derived(`/budget?annee=${data.year}`);
	const shown = (cents: number) => formatEuros(cents * sign || 0);
</script>

<PageHeader
	title="Reste prévu : {data.row.name}"
	description="Ce qui doit encore être comptabilisé d’ici le 31 décembre {data.year}."
	back={[back, `Budget ${data.year}`]}
/>

<Card>
	<dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
		<dt>Réalisé au {formatDate(data.asOf)}</dt>
		<dd class="text-right tabular-nums">{shown(data.row.actualCents)}</dd>
		<dt>Reste proposé par l’application</dt>
		<dd class="text-right tabular-nums">{shown(data.row.proposedCents)}</dd>
	</dl>
	<Form>
		<label class={field}>
			<span>Reste prévu retenu (€)</span>
			<input
				name="amount"
				value={toDecimalString(data.row.remainingCents * sign || 0)}
				inputmode="decimal"
				class={fullControl}
				aria-describedby="reste-aide"
			/>
		</label>
		<p id="reste-aide" class="text-muted text-sm">
			Mettez 0 si plus rien n’est attendu. Ce qui sera comptabilisé ensuite sera déduit de ce
			montant.
		</p>
		<div class={actions}>
			<Button>Enregistrer</Button>
			{#if data.row.corrected}
				<Button variant="secondary" name="proposed" value="1">Reprendre le calcul proposé</Button>
			{/if}
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
