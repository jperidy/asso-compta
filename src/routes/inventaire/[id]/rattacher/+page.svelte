<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const item = $derived(data.item);
	const back = $derived(origin() ?? `/inventaire/${item.id}`);
	const options = $derived<[string, string][]>([
		['', 'Aucun : ce matériel est seul'],
		...data.assemblies
	]);
</script>

<PageHeader back={[back, origin() ? originLabel(back) : item.name]} title="Dans quel ensemble ?" />

<Card>
	<p>
		{item.name} reste un équipement à part entière, avec son journal, ses documents et ses valeurs. Dans
		un ensemble, il prend la famille et le parc de celui-ci.
	</p>
	<Form>
		<Field label="Ensemble" name="assemblyId" {options} value={String(item.assemblyId ?? '')} />
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
	<div>
		<Button href="/inventaire/ensembles/nouveau?equipement={item.id}" variant="secondary">
			Créer un nouvel ensemble avec ce matériel
		</Button>
	</div>
</Card>
