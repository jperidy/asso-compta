<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import AccessFields from '#lib/components/AccessFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const account = $derived(data.account);
</script>

<PageHeader
	back={['/reglages/utilisateurs', 'Utilisateurs']}
	title={account.name}
	description={account.email}
/>

<Card>
	<Form action="?/update">
		{#key account.id}
			<label class="flex gap-2">
				<input type="checkbox" name="active" checked={account.active} /> Actif
			</label>
			<AccessFields value={account.access} />
		{/key}
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/reglages/utilisateurs" variant="secondary">Annuler</Button>
		</div>
	</Form>
	{#if account.pending && data.mailReady}
		<Form action="?/resend">
			<div><Button variant="secondary">Renvoyer l’invitation</Button></div>
		</Form>
	{/if}
</Card>
