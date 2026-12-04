<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader title="Connexion" />
<Card>
	<Form>
		<Field label="Adresse e-mail" name="email" type="email" autocomplete="username" required />
		<Field
			label="Mot de passe"
			name="password"
			type="password"
			autocomplete="current-password"
			required
		/>
		<Button>Se connecter</Button>
		<p class="text-center"><a href="/mot-de-passe-oublie">Mot de passe oublié ?</a></p>
	</Form>
</Card>
