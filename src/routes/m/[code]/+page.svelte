<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { equipmentStates } from '#lib/domain/inventory';

	let { data } = $props();
	const item = $derived(data.item);
</script>

<PageHeader
	title={item.name}
	description="{item.reference}{item.group ? ` · ${item.group}` : ''} · {equipmentStates[
		item.state
	]}"
/>

<Card
	title="Signaler un problème"
	description="Une pièce usée, une voile abîmée, un équipement à vérifier… L’équipe est prévenue."
>
	<Form>
		<Field
			label="Ce que vous avez remarqué"
			name="description"
			placeholder="Ex. Goupille de safran à changer"
			multiline
			required
			maxlength={1000}
		/>
		<Field
			label="Votre nom (facultatif)"
			name="author"
			autocomplete="name"
			hint="Pour que l’équipe puisse vous poser une question."
			maxlength={100}
		/>
		<div class="sr-only" aria-hidden="true">
			<label>Ne pas remplir<input name="website" tabindex="-1" autocomplete="off" /></label>
		</div>
		<div><Button>Envoyer le signalement</Button></div>
	</Form>
</Card>
