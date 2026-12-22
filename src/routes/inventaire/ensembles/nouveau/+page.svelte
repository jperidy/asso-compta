<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(origin() ?? '/inventaire');
</script>

<PageHeader back={[back, origin() ? originLabel(back) : 'Inventaire']} title="Nouvel ensemble" />

<Card>
	<p>
		Un ensemble regroupe des équipements, par exemple une coque et ses voiles. Les équipements
		gardent chacun leur fiche, leur journal et leurs valeurs ; l’ensemble en additionne les
		chiffres.
	</p>
	<Form>
		<Field
			label="Nom de l’ensemble"
			name="name"
			maxlength={450}
			hint="Facultatif : sans nom, l’ensemble porte celui des équipements choisis, à modifier ensuite."
		/>
		<Field
			label="Où le ranger"
			name="place"
			options={data.places}
			value={data.place}
			hint="Attention : les équipements choisis prennent la famille et le parc de l’ensemble. Avec un autre rangement que le leur, ou « Non classé », ils quittent leur parc actuel."
		/>
		<EquipmentPicker
			equipment={data.free}
			selected={data.selected}
			legend="Équipements de l’ensemble"
			hint="Seuls les équipements qui ne sont pas déjà dans un ensemble sont proposés. Vous pourrez en ajouter plus tard."
		/>
		<Field label="Observations" name="notes" multiline maxlength={2000} />
		<div class={actions}>
			<Button>Créer l’ensemble</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
