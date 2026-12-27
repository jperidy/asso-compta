<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const s = $derived(data.settings);
</script>

<PageHeader back={['/reglages', 'Réglages']} title="Communication" />

{#if data.local}
	<p class="rounded-lg bg-amber-100 p-3 text-amber-900" role="status">
		Ici, tous les messages arrivent dans Mailpit (MAIL_SINK) : rien ne part vers de vraies adresses.
	</p>
{/if}

<Form action="?/save">
	<Card title="Aspect des messages" description="Le serveur d’envoi est celui des réglages E-mail.">
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Couleur principale"
				name="mailBrandColor"
				value={s.mailBrandColor}
				hint="Bandeau du haut et liens. Le texte blanc dessus doit rester lisible."
			/>
			<Field label="Couleur d’accent" name="mailAccentColor" value={s.mailAccentColor} />
			<Field
				label="Adresse de réponse"
				name="mailReplyTo"
				type="email"
				value={s.mailReplyTo}
				hint="Vide : l’adresse e-mail de l’association."
			/>
			<Field label="Site de l’association" name="mailSiteUrl" type="url" value={s.mailSiteUrl} />
		</div>
		<Field
			label="Signature"
			name="mailSignature"
			multiline
			value={s.mailSignature}
			hint="Sous le nom de la personne qui écrit."
		/>
		<Field label="Pied de page" name="mailFooter" multiline value={s.mailFooter} />
		<label class="flex items-center gap-2">
			<input type="checkbox" name="mailLogoWhite" checked={s.mailLogoWhite} />
			Logo en blanc sur le bandeau
		</label>
		<p class="text-muted -mt-2 text-sm">
			Les traits foncés du logo deviennent blancs et les zones claires transparentes, pour qu’il se
			lise sur la couleur du bandeau (PNG seulement ; décochez pour un logo déjà clair ou en
			couleurs).
		</p>
	</Card>

	<Card
		title="Cadence des envois"
		description="L’hébergeur peut limiter le nombre de messages par heure : réglez ici ce qu’il accepte."
	>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Durée d’un lot (secondes)"
				name="mailBatchSeconds"
				type="number"
				value={s.mailBatchSeconds}
			/>
			<Field
				label="Pause entre deux messages (millisecondes)"
				name="mailDelayMs"
				type="number"
				value={s.mailDelayMs}
			/>
			<Field
				label="Plafond par heure"
				name="mailMaxPerHour"
				type="number"
				value={s.mailMaxPerHour}
			/>
			<Field label="Plafond par jour" name="mailMaxPerDay" type="number" value={s.mailMaxPerDay} />
			<Field
				label="Seuil du disjoncteur (%)"
				name="mailBreakerPercent"
				type="number"
				value={s.mailBreakerPercent}
				hint="Un envoi se suspend de lui-même quand plus de ce pourcentage de messages est refusé. 0 : jamais."
			/>
		</div>
	</Card>

	<Card title="Sécurité">
		<label class="flex items-center gap-2">
			<input type="checkbox" name="mailTestRequired" checked={s.mailTestRequired} />
			Exiger un test avant un envoi groupé
		</label>
		<Field
			label="Redemander le mot de passe au-delà de (destinataires)"
			name="mailPasswordAbove"
			type="number"
			value={s.mailPasswordAbove}
			hint="Pour lancer ou reprendre un envoi à plus de personnes que ce nombre. 0 : jamais."
		/>
		<Field
			label="Mots d’adresses de remplissage"
			name="mailFillerWords"
			multiline
			value={s.mailFillerWords}
			hint="Une adresse dont le début est l’un de ces mots (test, xxx…) n’est pas utilisée. Séparés par des virgules."
		/>
	</Card>

	<div class={actions}>
		<Button>Enregistrer</Button>
		<Button variant="secondary" href="/reglages">Annuler</Button>
	</div>
</Form>

<Card
	title="Adresses d’expédition"
	description="L’expéditeur se choisit pour chaque message, parmi les adresses que la personne a le droit d’utiliser. Une adresse dont le mot de passe est enregistré envoie depuis sa propre boîte ; les autres passent par le compte des réglages E-mail."
>
	<DataTable
		caption="Adresses d’expédition"
		columns={['Nom affiché', 'Adresse', 'Réponses à', 'Connexion', 'Utilisable par', '']}
		rows={data.senders}
		empty="Aucune adresse : l’adresse des réglages E-mail est utilisée."
	>
		{#snippet cells(sender)}
			<td>
				<a href="/reglages/communication/expediteurs/{sender.id}">{sender.name}</a>
				{#if sender.isDefault}<Badge text="Par défaut" />{/if}
			</td>
			<td>{sender.email}</td>
			<td>{sender.replyTo || 'Adresse de réponse des réglages'}</td>
			<td>{sender.hasPassword ? 'Sa propre boîte' : 'Compte des réglages E-mail'}</td>
			<td>
				{#if !sender.restricted}Accès complet à Communication{:else}{sender.users
						.map((user) => user.name)
						.join(', ') || 'Personne'}{/if}
			</td>
			<td class="flex flex-wrap gap-2">
				{#if !sender.isDefault}
					<Form action="?/defaultSender">
						<input type="hidden" name="id" value={sender.id} />
						<Button variant="secondary">
							Choisir par défaut<span class="sr-only"> : {sender.name}</span>
						</Button>
					</Form>
				{/if}
				{#if !sender.isDefault || data.senders.length === 1}
					<Confirm
						label="Supprimer"
						context={sender.name}
						explanation="Les messages qui l’utilisaient prendront l’adresse par défaut."
						action="?/deleteSender"
					>
						<input type="hidden" name="id" value={sender.id} />
					</Confirm>
				{/if}
			</td>
		{/snippet}
	</DataTable>
	<div class="flex flex-wrap gap-2">
		<Button href="/reglages/communication/expediteurs/nouveau">Ajouter une adresse</Button>
		<Button variant="secondary" href="/reglages/communication/domaine">
			Contrôler le domaine d’envoi
		</Button>
	</div>
</Card>

<Card
	title="Tâche planifiée de l’hébergeur"
	description="Pour que les messages partent même quand personne n’est connecté : appelez cette adresse toutes les 5 minutes."
>
	<dl class="grid gap-2">
		<div>
			<dt class="text-muted text-sm">Adresse</dt>
			<dd class="font-mono break-all">{data.address}</dd>
		</div>
		<div>
			<dt class="text-muted text-sm">En-tête</dt>
			<dd class="font-mono break-all">Authorization: Bearer {data.token}</dd>
		</div>
	</dl>
	<p class="text-sm">
		C’est le même secret que pour les rappels du soir (<a href="/reglages/rappels">
			Réglages, Rappels
		</a>). Sans tâche planifiée, l’envoi avance quand quelqu’un ouvre la page de suivi du message.
	</p>
</Card>
