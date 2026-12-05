<script lang="ts">
	import { control } from '#lib/components/ui/styles';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { roles } from '#lib/domain/labels';

	let { data } = $props();
</script>

<PageHeader title="Utilisateurs" />
<SettingsNav />

<Card
	title="Inviter une personne"
	description="Elle reçoit un e-mail pour choisir elle-même son mot de passe."
>
	{#if data.mailReady}
		<Form action="?/invite">
			<div class="grid items-start gap-4 sm:grid-cols-3">
				<Field label="Nom" name="name" required />
				<Field label="Adresse e-mail" name="email" type="email" required />
				<Field label="Profil" name="role" options={Object.entries(roles)} value="EDITOR" />
			</div>
			<p class="text-muted text-sm">
				Administrateur : tout. Saisie : dépenses, devis, factures. Lecture : consultation seule.
			</p>
			<div><Button>Envoyer l’invitation</Button></div>
		</Form>
	{:else}
		<p class="rounded-xl border border-amber-300 bg-amber-50 p-4">
			L’envoi d’e-mails n’est pas encore configuré. <a href="/reglages/email">
				Configurer l’e-mail
			</a>
		</p>
	{/if}
</Card>

<Card title="Comptes existants">
	<ul class="divide-line divide-y">
		{#each data.users as user (user.id)}
			<li class="flex flex-col gap-2 py-4">
				<p class="flex flex-wrap items-center gap-2">
					<strong>{user.name}</strong>
					<span class="text-muted">{user.email}</span>
					{#if user.pending}<Badge tone="warning" text="Invitation en attente" />{/if}
				</p>
				<div class="flex flex-wrap items-end gap-3">
					<Form action="?/update" class="flex flex-wrap items-center gap-4">
						<input type="hidden" name="user" value={user.id} />
						<select class="{control} w-48" name="role" aria-label="Profil de {user.name}">
							{#each Object.entries(roles) as [value, label] (value)}
								<option {value} selected={value === user.role}>{label}</option>
							{/each}
						</select>
						<label class="flex gap-2">
							<input type="checkbox" name="active" checked={user.active} /> Actif
						</label>
						<Button variant="secondary">Enregistrer</Button>
					</Form>
					{#if user.pending && data.mailReady}
						<Form action="?/resend">
							<input type="hidden" name="user" value={user.id} />
							<Button variant="secondary">Renvoyer l’invitation</Button>
						</Form>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</Card>
