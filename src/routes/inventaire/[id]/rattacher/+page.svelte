<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const item = $derived(data.item);
	const options = $derived<[string | number, string][]>([
		['', 'Aucun : ce matériel est seul'],
		...data.objects.map((object): [number, string] => [
			object.id,
			`${object.name} (${object.reference}${object.group && ` · ${object.group}`})`
		])
	]);
</script>

<PageHeader back={[`/inventaire/${item.id}`, item.name]} title="Fait partie de…" />

<Card>
	<p>
		{item.name} garde son journal, ses documents et ses valeurs. Rattaché à un objet, il en prend la catégorie
		et la flotte.
	</p>
	<Form>
		<Field label="Objet" name="parentId" {options} value={String(item.parentId ?? '')} />
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/inventaire/{item.id}" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
