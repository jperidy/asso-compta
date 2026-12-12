<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { roles } from '#lib/domain/labels';
	import { areas, levels, parsePermissions } from '#lib/domain/permissions';

	let { data } = $props();
	const account = $derived(data.account);
	const chosen = $derived(parsePermissions(account.permissions));
</script>

<PageHeader
	back={['/reglages/utilisateurs', 'Utilisateurs']}
	title={account.name}
	description={account.email}
/>

<Card>
	<Form action="?/update">
		{#key account.id}
			<Field label="Profil" name="role" options={Object.entries(roles)} value={account.role} />
			<label class="flex gap-2">
				<input type="checkbox" name="active" checked={account.active} /> Actif
			</label>
			<fieldset class="flex flex-col gap-3">
				<legend class="font-medium">Accès par menu</legend>
				<p class="text-muted text-sm">
					Le profil fixe le maximum : « Lecture » ne permet jamais la saisie. Un administrateur a
					accès à tout. « Aucun accès » masque le menu et refuse ses pages.
				</p>
				{#each areas as area (area.id)}
					<Field
						label={area.label}
						name="area-{area.id}"
						options={Object.entries(levels).filter(
							([level]) => canWrite(account.role) || level !== 'write'
						)}
						value={chosen[area.id] ?? (canWrite(account.role) ? 'write' : 'read')}
					/>
				{/each}
			</fieldset>
		{/key}
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/reglages/utilisateurs" variant="secondary">Annuler</Button>
		</div>
	</Form>
	{#if account.pending && data.mailReady}
		<Form action="?/resend">
			<div><Button variant="secondary">Renvoyer l’invitation</Button></div>
		</Form>
	{/if}
</Card>
