<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { roles } from '#lib/domain/labels';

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
			<Field label="Profil" name="role" options={Object.entries(roles)} value={account.role} />
			<label class="flex gap-2">
				<input type="checkbox" name="active" checked={account.active} /> Actif
			</label>
		{/key}
		<div class="flex flex-wrap gap-2">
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
