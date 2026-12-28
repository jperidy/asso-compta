<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import GrantForm from '#lib/components/GrantForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const back = $derived(carry('/exports/subventions'));
</script>

<PageHeader back={[back, 'Subventions d’investissement']} title="Ajouter une subvention" />

<Card description="Cette fiche ne passe aucune écriture : elle sert à calculer la reprise.">
	{#if data.booking}
		<p>
			Versement rattaché : {formatDate(data.booking.date)} - {data.booking.label} -
			<Money cents={data.booking.amountCents} />
		</p>
	{/if}
	<Form>
		{#if data.booking}<input type="hidden" name="entry" value={data.booking.id} />{/if}
		<GrantForm agreements={data.agreements} grant={data.booking ?? undefined} />
		<div class={actions}>
			<Button>Ajouter la subvention</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
