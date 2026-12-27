<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';

	interface Props {
		sender?: {
			name: string;
			email: string;
			replyTo: string;
			hasPassword: boolean;
			restricted: boolean;
			users: { id: number }[];
		};
		people: { id: number; name: string; email: string }[];
	}
	let { sender, people }: Props = $props();

	const mounted = useMounted();
	let who = $derived(sender?.restricted ? 'chosen' : 'all');
	const allowed = $derived(new Set(sender?.users.map((user) => user.id)));
</script>

<Form>
	<Card title="Adresse">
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
			required
		/>
		<Field
			label="Adresse de réponse"
			name="replyTo"
			type="email"
			value={sender?.replyTo ?? ''}
			hint="Vide : l’adresse de réponse des réglages de communication."
		/>
	</Card>

	<Card
		title="Connexion au serveur d’envoi"
		description="Avec son mot de passe, l’adresse envoie depuis sa propre boîte. Sans lui, elle passe par le compte des réglages E-mail, et le serveur doit accepter d’écrire en son nom."
	>
		<Field
			label="Mot de passe de la boîte"
			name="mailboxPassword"
			type="password"
			autocomplete="new-password"
			hint={sender?.hasPassword
				? 'Un mot de passe est enregistré. Laisser vide pour le conserver.'
				: 'Facultatif. Il est vérifié auprès du serveur, puis gardé chiffré.'}
		/>
		{#if sender?.hasPassword}
			<label class="flex items-center gap-2">
				<input type="checkbox" name="forgetPassword" class="size-5" />
				Oublier le mot de passe enregistré
			</label>
		{/if}
	</Card>

	<Card title="Qui peut l’utiliser">
		<fieldset class="flex flex-col gap-2">
			<legend class="sr-only">Qui peut utiliser cette adresse</legend>
			<label class="flex items-center gap-3">
				<input type="radio" name="who" value="all" bind:group={who} class="size-5" />
				Toute personne qui a l’accès complet à Communication
			</label>
			<label class="flex items-center gap-3">
				<input type="radio" name="who" value="chosen" bind:group={who} class="size-5" />
				Seulement les personnes cochées
			</label>
		</fieldset>
		{#if who === 'chosen' || !mounted.current}
			<fieldset class="flex flex-col gap-2">
				<legend class="mb-2 font-medium">Personnes autorisées</legend>
				{#each people as person (person.id)}
					<label class="flex items-center gap-3">
						<input
							type="checkbox"
							name="userId"
							value={person.id}
							checked={allowed.has(person.id)}
							class="size-5"
						/>
						<span class="min-w-0 break-words">
							{person.name} <span class="text-muted text-sm">({person.email})</span>
						</span>
					</label>
				{/each}
			</fieldset>
			<p class="text-muted text-sm">
				La liste montre les personnes qui ont l’accès complet à Communication (<a
					href="/reglages/utilisateurs"
				>
					Réglages, Utilisateurs
				</a>). Un administrateur doit être coché lui aussi pour utiliser l’adresse.
			</p>
		{/if}
	</Card>

	<div class={actions}>
		<Button>Enregistrer</Button>
		<Button variant="secondary" href="/reglages/communication">Annuler</Button>
	</div>
</Form>
