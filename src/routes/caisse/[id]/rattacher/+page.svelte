<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';
	import { remainingOf } from '#lib/domain/payments';

	let { data } = $props();
	const incoming = $derived(data.movement.cents > 0);
	const options = $derived<[string | number, string][]>([
		['', incoming ? 'Choisir une facture' : 'Choisir une dépense'],
		...(incoming
			? data.sales.map((s): [number, string] => [
					s.id,
					`${s.number} - ${s.client} - reste ${formatEuros(remainingOf(s.totalCents, s.payments))}`
				])
			: data.purchases.map((p): [number, string] => [
					p.id,
					`${p.number} - ${p.who} - ${p.label} - reste ${formatEuros(remainingOf(p.amountCents, p.payments))}`
				]))
	]);
</script>

<PageHeader back={['/caisse', 'Espèces et chèques']} title="Rattacher des espèces" />

<Card>
	<p>
		{formatDate(data.movement.date)} - {data.movement.label} -
		<Money cents={Math.abs(data.movement.cents)} />
	</p>
	<Form>
		<input type="hidden" name="type" value={incoming ? 'sale' : 'purchase'} />
		<Field
			label={incoming ? 'Facture réglée par ces espèces' : 'Dépense payée par ces espèces'}
			name="target"
			{options}
			hint="Le paiement en espèces est enregistré à la date du mouvement ; il ne peut pas dépasser le reste à régler."
		/>
		<div class={actions}>
			<Button>Rattacher</Button>
			<Button href="/caisse" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
