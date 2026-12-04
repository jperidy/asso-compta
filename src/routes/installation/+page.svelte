<script lang="ts">
	import PasswordFields from '#lib/components/PasswordFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader
	title="Première installation"
	description="Créez votre association et le premier compte administrateur."
/>
<Card>
	<Form>
		<Field label="Nom de l’association" name="organizationName" required />
		<Field label="Votre nom" name="userName" autocomplete="name" required />
		<Field label="Votre adresse e-mail" name="email" type="email" autocomplete="email" required />
		<PasswordFields />
		<Button>Créer l’association</Button>
	</Form>
</Card>
