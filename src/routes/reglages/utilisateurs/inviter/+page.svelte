<script lang="ts">
	import { page } from '$app/state';
	import { actions, fullControl } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import AccessFields from '#lib/components/AccessFields.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/reglages/utilisateurs', 'Utilisateurs']}
	title="Inviter une personne"
	description="Elle choisit elle-même son mot de passe, grâce à un lien reçu par e-mail ou transmis par vous."
/>

<Card>
	{#if page.form?.link}
		<div class="flex flex-col gap-3" role="group" aria-label="Lien d’invitation">
			<p>
				Le compte est créé. Transmettez ce lien à la personne : il lui permet de choisir son mot de
				passe, pendant 7 jours. Il ne sera plus affiché.
			</p>
			<input readonly value={page.form.link} class={fullControl} aria-label="Lien d’invitation" />
			<div class={actions}>
				<Button href="/reglages/utilisateurs">Terminer</Button>
			</div>
		</div>
	{:else}
		<Form action={data.mailReady ? '?/mail' : '?/link'}>
			<div class="grid items-start gap-4 sm:grid-cols-2">
				<Field label="Nom" name="name" placeholder="Prénom Nom" required />
				<Field label="Adresse e-mail" name="email" type="email" required />
			</div>
			<AccessFields />
			{#if !data.mailReady}
				<p class="rounded-xl border border-amber-300 bg-amber-50 p-4">
					L’envoi d’e-mails n’est pas encore configuré : vous recevrez un lien à transmettre
					vous-même.
					<a href="/reglages/email">Configurer l’e-mail</a>
				</p>
			{/if}
			<div class={actions}>
				{#if data.mailReady}
					<Button>Envoyer l’invitation</Button>
				{:else}
					<Button>Créer le compte et obtenir le lien</Button>
				{/if}
				<Button href="/reglages/utilisateurs" variant="secondary">Annuler</Button>
			</div>
		</Form>
	{/if}
</Card>
