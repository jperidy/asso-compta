<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const item = $derived(data.item);
</script>

<PageHeader
	back={['/inventaire', 'Inventaire']}
	title="Compléter une fiche"
	description="{data.remaining} fiche(s) à compléter. Il manque : {data.missing.join(', ')}."
/>

<Card title={item.name}>
	<p class="text-muted">
		{[item.category, item.fleet, item.location].filter(Boolean).join(' · ') || 'Non classé'}
	</p>
	{#key item.id}
		<Form upload>
			<input type="hidden" name="id" value={item.id} />
			{#if data.missing.includes('numéro de série')}
				<Field label="Numéro de série" name="serialNumber" hint="Gravé ou collé sur le matériel." />
			{/if}
			{#if data.missing.includes('photo')}
				<FileDrop
					label="Photo"
					name="photo"
					accept="image/jpeg,image/png,image/webp"
					hint="JPEG, PNG ou WebP, 10 Mo au plus"
					camera
					shrink={1600}
				/>
			{/if}
			<div class={actions}>
				<Button>Enregistrer et passer au suivant</Button>
				<Button href={data.skipHref} variant="secondary">Passer cette fiche</Button>
				<Button href="/inventaire" variant="secondary">Arrêter</Button>
			</div>
		</Form>
	{/key}
</Card>
