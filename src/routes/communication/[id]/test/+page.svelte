<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data, form } = $props();
	const addresses = $derived([{ id: 0, email: data.own, label: 'mon compte' }, ...data.saved]);
</script>

<PageHeader
	back={[`/communication/${data.id}`, data.subject || 'Message']}
	title="Envoyer un test"
/>

{#if form && 'sent' in form}
	<p role="status" class="rounded-lg bg-green-100 p-3 text-green-900">{form.sent}</p>
{/if}

<Card
	description="Le message part tel que les destinataires le recevront, avec « [TEST] » dans l’objet. Le lien de désinscription ne désinscrit personne. Un test ne change aucun état et ne compte pas dans les envois, même vers une adresse désinscrite."
>
	<Form action="?/send">
		<fieldset class="flex flex-col gap-2">
			<legend class="font-medium">Envoyer à</legend>
			{#each addresses as address, i (address.email)}
				<label class="flex items-center gap-3">
					<input type="checkbox" name="to" value={address.email} checked={i === 0} class="size-5" />
					<span>
						{address.email}{#if address.label}<span class="text-muted ml-1.5 text-sm">
								({address.label})
							</span>{/if}
					</span>
				</label>
			{/each}
		</fieldset>
		<Field
			label="Une autre adresse"
			name="other"
			type="text"
			hint="Une adresse de votre choix ; plusieurs possibles, séparées par une virgule ({data.max} au plus en tout)."
		/>
		<label class="flex items-center gap-3">
			<input type="checkbox" name="remember" class="size-5" /> Enregistrer cette adresse pour mes prochains
			tests
		</label>
		<p class="text-muted text-sm">
			En production le test part par le vrai serveur : c’est aussi un essai de délivrabilité (boîte
			principale ou indésirables ?).
		</p>
		<div class={actions}>
			<Button>Envoyer le test</Button>
			<Button variant="secondary" href="/communication/{data.id}">Retour au message</Button>
		</div>
	</Form>
</Card>

{#if data.status.state !== 'none'}
	<p>
		{#if data.status.state === 'fresh'}<Badge
				tone="good"
				text="Test à jour : le message n’a pas changé depuis"
			/>{:else}<Badge tone="warning" text="Le message a changé depuis le dernier test" />{/if}
	</p>
{/if}

{#if data.results.length}
	<Card title="Derniers tests">
		<ul class="list-disc pl-5">
			{#each data.results as r (r.id)}
				<li>
					{r.email} : {#if r.ok}<Badge tone="good" text="Accepté par le serveur" />{:else}<Badge
							tone="bad"
							text="Refusé"
						/>
						{r.error}{/if}
				</li>
			{/each}
		</ul>
		<p class="text-sm">
			Vérifiez dans chaque boîte : arrivée, dossier (principale ou indésirables), affichage sur
			téléphone.
		</p>
	</Card>
{/if}

{#if data.saved.length}
	<Card title="Mes adresses d’essai">
		<ul class="divide-line divide-y">
			{#each data.saved as saved (saved.id)}
				<li class="flex flex-wrap items-center justify-between gap-2 py-2">
					<span>{saved.email}</span>
					<Confirm
						label="Retirer"
						context={saved.email}
						explanation="Cette adresse n’apparaîtra plus dans votre liste d’essai."
						action="?/forget"
					>
						<input type="hidden" name="id" value={saved.id} />
					</Confirm>
				</li>
			{/each}
		</ul>
	</Card>
{/if}
