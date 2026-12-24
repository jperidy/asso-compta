<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/communication/adresses', 'Adresses']} title="Réinscrire {data.email}" />
<Card
	description="À faire seulement si la personne l’a demandé clairement. Elle recevra de nouveau les messages."
>
	{#if data.reason}<p>
			Désinscription : {data.reason}{#if data.by}
				({data.by}){/if}
		</p>{/if}
	<Form>
		<Field
			label="Pourquoi la réinscrire ?"
			name="reason"
			required
			hint="Par exemple : redemandé par téléphone."
		/>
		<div class={actions}>
			<Button>Réinscrire</Button>
			<Button variant="secondary" href="/communication/adresses">Annuler</Button>
		</div>
	</Form>
</Card>
