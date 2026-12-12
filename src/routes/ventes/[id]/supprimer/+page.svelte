<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { carry } from '#lib/components/origin';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const quote = $derived(data.kind === 'QUOTE');
</script>

<PageHeader
	back={[carry(`/ventes/${data.id}`), quote ? 'Le devis' : 'Le brouillon']}
	title={quote ? 'Supprimer ce devis' : 'Supprimer ce brouillon'}
/>

<Card>
	<p>{data.client} - {data.subject} - <Money cents={data.totalCents} /></p>
	<p>
		{quote ? 'Ce devis n’a pas été validé' : 'Ce brouillon n’a pas été validé'} : il n’a pas de numéro
		et n’a pu être envoyé à personne. Sa suppression est définitive et ne laisse aucune trace dans la
		numérotation.
	</p>
	<Form action="?/delete">
		<div class={actions}>
			<Button variant="danger">{quote ? 'Supprimer le devis' : 'Supprimer le brouillon'}</Button>
			<Button href={carry(`/ventes/${data.id}`)} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
