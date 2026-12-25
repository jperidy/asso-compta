<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';

	let { sender }: { sender?: { name: string; email: string; replyTo: string } } = $props();
</script>

<Form>
	<Field
		label="Nom affiché"
		name="name"
		value={sender?.name ?? ''}
		hint="Ce que la personne voit comme expéditeur, par exemple « Secrétariat du club »."
		required
	/>
	<Field
		label="Adresse d’expédition"
		name="email"
		type="email"
		value={sender?.email ?? ''}
		hint="Le serveur d’envoi doit accepter d’écrire au nom de cette adresse (même domaine que le compte, en général)."
		required
	/>
	<Field
		label="Adresse de réponse"
		name="replyTo"
		type="email"
		value={sender?.replyTo ?? ''}
		hint="Vide : l’adresse de réponse des réglages de communication."
	/>
	<div class={actions}>
		<Button>Enregistrer</Button>
		<Button variant="secondary" href="/reglages/communication">Annuler</Button>
	</div>
</Form>
