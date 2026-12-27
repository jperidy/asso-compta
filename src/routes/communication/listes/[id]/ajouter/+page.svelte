<script lang="ts">
	import MemberPicker from '#lib/components/MemberPicker.svelte';
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(`/communication/listes/${data.list.id}`);
</script>

<PageHeader back={[back, data.list.name]} title="Ajouter des membres" />
<Card>
	<Form>
		<MemberPicker inside={data.inside} />
		<div class={actions}>
			<Button>Ajouter à la liste</Button>
			<Button variant="secondary" href={back}>Annuler</Button>
		</div>
	</Form>
</Card>
