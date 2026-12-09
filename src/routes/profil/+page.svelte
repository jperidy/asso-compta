<script lang="ts">
	import PasswordFields from '#lib/components/PasswordFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { roles } from '#lib/domain/labels';

	let { data } = $props();
</script>

<PageHeader title="Mon profil" description="Votre rôle : {roles[data.user!.role]}." />

<Card
	title="Mes informations"
	description="Le nom s’affiche dans le menu. L’adresse sert à vous connecter."
>
	<Form action="?/profile">
		<div class="grid items-start gap-4 sm:grid-cols-2">
			<Field
				label="Nom et prénom"
				name="name"
				placeholder="Prénom Nom"
				value={data.profile.name}
				autocomplete="name"
				required
			/>
			<Field
				label="Adresse e-mail"
				name="email"
				type="email"
				value={data.profile.email}
				autocomplete="email"
				required
			/>
			<Field
				label="Votre mot de passe"
				name="currentPassword"
				type="password"
				hint="Seulement si vous changez d’adresse"
				autocomplete="current-password"
			/>
		</div>
		<div><Button>Enregistrer</Button></div>
	</Form>
</Card>

<Card
	title="Mot de passe"
	description="Après le changement, vos autres connexions (autres appareils) sont fermées."
>
	<Form action="?/password">
		<div class="max-w-md">
			<Field
				label="Mot de passe actuel"
				name="current"
				type="password"
				autocomplete="current-password"
				required
			/>
		</div>
		<PasswordFields />
		<div><Button>Changer le mot de passe</Button></div>
	</Form>
</Card>
