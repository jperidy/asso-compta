<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { roles } from '#lib/domain/labels';

	let { data } = $props();
</script>

<PageHeader
	back={['/reglages/utilisateurs', 'Utilisateurs']}
	title="Inviter une personne"
	description="Elle reçoit un e-mail pour choisir elle-même son mot de passe."
/>

<Card>
	{#if data.mailReady}
		<Form>
			<div class="grid items-start gap-4 sm:grid-cols-3">
				<Field label="Nom" name="name" placeholder="Prénom Nom" required />
				<Field label="Adresse e-mail" name="email" type="email" required />
				<Field label="Profil" name="role" options={Object.entries(roles)} value="EDITOR" />
			</div>
			<p class="text-muted text-sm">
				Administrateur : tout. Saisie : dépenses, devis, factures. Lecture : consultation seule.
			</p>
			<div class={actions}>
				<Button>Envoyer l’invitation</Button>
				<Button href="/reglages/utilisateurs" variant="secondary">Annuler</Button>
			</div>
		</Form>
	{:else}
		<p class="rounded-xl border border-amber-300 bg-amber-50 p-4">
			L’envoi d’e-mails n’est pas encore configuré. <a href="/reglages/email">
				Configurer l’e-mail
			</a>
		</p>
	{/if}
</Card>
