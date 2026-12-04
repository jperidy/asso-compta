<script lang="ts">
	import Field from '../ui/Field.svelte';

	let { organization: o }: { organization: Record<string, unknown> } = $props();
</script>

<p class="text-muted text-sm">
	Le serveur d’envoi (SMTP) permet d’inviter des utilisateurs et de réinitialiser un mot de passe.
	Ces informations sont fournies par votre hébergeur ou votre messagerie.
</p>
<div class="grid items-start gap-4 sm:grid-cols-2">
	<Field label="Serveur SMTP" name="smtpHost" value={String(o.smtpHost ?? '')} required />
	<Field
		label="Port"
		name="smtpPort"
		format="integer"
		value={Number(o.smtpPort)}
		hint="Souvent 587 ou 465"
		required
	/>
	<Field label="Identifiant" name="smtpUser" value={String(o.smtpUser ?? '')} autocomplete="off" />
	<Field
		label="Mot de passe SMTP"
		name="password"
		type="password"
		autocomplete="new-password"
		hint="Laisser vide pour conserver le mot de passe enregistré."
	/>
	<Field
		label="Adresse d’expédition"
		name="smtpFrom"
		type="email"
		value={String(o.smtpFrom ?? '')}
		required
	/>
</div>
<label class="flex gap-2">
	<input type="checkbox" name="smtpSecure" checked={Boolean(o.smtpSecure)} />
	Connexion chiffrée dès l’ouverture (TLS, généralement le port 465)
</label>
