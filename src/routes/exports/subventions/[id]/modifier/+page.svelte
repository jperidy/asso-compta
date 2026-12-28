<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import GrantForm from '#lib/components/GrantForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const base = $derived(`/exports/subventions/${data.grant.id}`);
</script>

<PageHeader back={[carry(base), data.grant.label]} title="Modifier la subvention" />

<Card>
	<Form>
		<GrantForm agreements={data.agreements} grant={data.grant} />
		<div class={actions}>
			<Button>Enregistrer les modifications</Button>
			<Button href={carry(base)} variant="secondary">Annuler</Button>
		</div>
	</Form>
	<p><a href={carry(`${base}/supprimer`)}>Supprimer la subvention…</a></p>
</Card>
