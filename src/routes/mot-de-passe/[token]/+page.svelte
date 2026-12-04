<script lang="ts">
	import PasswordFields from '#lib/components/PasswordFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Choisir mon mot de passe" />
<Card>
	{#if data.account}
		<p>Compte : <strong>{data.account.email}</strong></p>
		<Form>
			<PasswordFields />
			<Button>Enregistrer et me connecter</Button>
		</Form>
	{:else}
		<p>Ce lien n’est plus valable.</p>
		<p><a href="/mot-de-passe-oublie">Demander un nouveau lien</a></p>
	{/if}
</Card>
