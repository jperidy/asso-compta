<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader
	title="Mot de passe oublié"
	description="Un lien pour en choisir un nouveau vous sera envoyé."
/>
<Card>
	<Form guarded={false}>
		<Field label="Adresse e-mail" name="email" type="email" autocomplete="username" required />
		<Button>Envoyer le lien</Button>
		<p class="text-center"><a href="/connexion">Retour à la connexion</a></p>
	</Form>
</Card>
