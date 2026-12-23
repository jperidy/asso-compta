<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Connexion" />
{#if data.missingFiles}
	<p role="alert" class="mb-4 rounded-xl border border-red-300 bg-red-50 p-4">
		Les données sont restaurées, mais {data.missingFiles} justificatif(s) ne sont ni dans le fichier ni
		dans le stockage. Refaites une sauvegarde sur l’application d’origine, téléchargez-la, puis restaurez-la
		ici.
	</p>
{/if}
<Card>
	<Form guarded={false}>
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
