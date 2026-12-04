<script lang="ts">
	import MailFields from '#lib/components/organization/MailFields.svelte';
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="E-mail" description="Nécessaire pour envoyer les invitations." />
<SettingsNav />

<Card title="Serveur d’envoi">
	<Form action="?/save">
		<MailFields organization={data.organization} />
		<div><Button>Enregistrer</Button></div>
	</Form>
</Card>

{#if data.configured}
	<Card title="Vérifier" description="Un message est envoyé à votre propre adresse.">
		<Form action="?/test"><div><Button variant="secondary">Envoyer un test</Button></div></Form>
	</Card>
{/if}
