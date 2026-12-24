<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/communication/adresses', 'Adresses']} title="Mettre une adresse de côté" />
<Card
	description="L’adresse ne reçoit plus rien, dans aucun message, jusqu’à ce que quelqu’un la déclare bonne."
>
	<Form>
		<Field label="Adresse e-mail" name="email" type="email" value={data.email} required />
		<Field label="Motif" name="reason" options={data.reasons.map((r) => [r, r])} required />
		<Field label="Note (facultatif)" name="note" />
		<div class={actions}>
			<Button>Mettre de côté</Button>
			<Button variant="secondary" href="/communication/adresses">Annuler</Button>
		</div>
	</Form>
</Card>
