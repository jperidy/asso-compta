<script lang="ts">
	import MemberPicker from '#lib/components/MemberPicker.svelte';
	import { origin } from '#lib/components/origin';
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	const back = $derived(origin() ?? '/communication/listes');
</script>

<PageHeader
	back={[back, origin() ? 'Choisir le public' : 'Listes de diffusion']}
	title="Nouvelle liste de diffusion"
/>
<Card>
	<Form>
		<Field
			label="Nom de la liste"
			name="name"
			required
			placeholder="Ex. Bureau, Conseil d’administration"
		/>
		<MemberPicker />
		<div class={actions}>
			<Button>Créer la liste</Button>
			<Button variant="secondary" href={back}>Annuler</Button>
		</div>
	</Form>
</Card>
