<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const item = $derived(data.item);
</script>

<PageHeader back={[`/inventaire/${item.id}`, item.name]} title="Photo" />

<Card>
	{#if item.photo}
		<img
			src="/pieces/{item.photo.id}"
			alt="Photo actuelle : {item.name}"
			class="max-h-64 self-start rounded-xl object-contain"
		/>
	{/if}
	<Form action="?/save" upload>
		<FileDrop
			label={item.photo ? 'Nouvelle photo' : 'Photo'}
			name="photo"
			accept="image/jpeg,image/png,image/webp"
			hint="JPEG, PNG ou WebP, 10 Mo au plus"
			required
			camera
			shrink={1600}
		/>
		<div class={actions}>
			<Button>Enregistrer la photo</Button>
			<Button href="/inventaire/{item.id}" variant="secondary">Annuler</Button>
		</div>
	</Form>
	{#if item.photo}
		<Confirm
			action="?/delete"
			label="Retirer la photo"
			explanation="La fiche n’aura plus de photo."
		/>
	{/if}
</Card>
