<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	import { page } from '$app/state';
	import { isAdmin } from '#lib/domain/permissions';

	let { data } = $props();
</script>

<PageHeader
	back={[`/communication/${data.id}`, data.subject || 'Message']}
	title="Envoyer « {data.subject} »"
/>

<Card title="Récapitulatif">
	<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
		<div>
			<dt class="text-muted text-sm">Destinataires</dt>
			<dd class="font-medium">
				{data.counts.kept} adresses{#if data.counts.removed}, dont {data.counts.removed} retirée{data
						.counts.removed > 1
						? 's'
						: ''} à la main{/if}
			</dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Expéditeur</dt>
			<dd class="font-medium">
				{data.from}
				{#if isAdmin(page.data.user)}
					<a class="text-sm font-normal" href="/reglages/communication/domaine">
						Contrôler le domaine
					</a>
				{/if}
			</dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Réponses à</dt>
			<dd class="font-medium">{data.replyTo || 'à renseigner'}</dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Durée estimée</dt>
			<dd class="font-medium">environ {data.minutes} minute{data.minutes > 1 ? 's' : ''}</dd>
		</div>
	</dl>
	<h3 class="text-lg font-semibold">Contrôles</h3>
	{#if data.stops.length}
		<ul class="flex flex-col gap-2">
			{#each data.stops as stop (stop)}<li>
					<Badge tone="warning" text="À faire" />
					{stop}
				</li>{/each}
		</ul>
		<p><a href="/communication/{data.id}">Retour à la synthèse</a></p>
	{:else}
		<p><Badge tone="good" text="Prêt" /> Adresses vérifiées, test fait, rien ne manque.</p>
	{/if}
	{#if data.warnings.length}
		<ul class="list-disc pl-5 text-amber-900">
			{#each data.warnings as w (w)}<li>{w}</li>{/each}
		</ul>
	{/if}
	{#if data.first}
		<p class="rounded-lg bg-amber-100 p-3 text-amber-900">
			Premier envoi : pour protéger la réputation de votre domaine, commencez par un petit public
			(le bureau, puis une centaine d’adresses).
		</p>
	{/if}
	{#if data.draft}
		<Form>
			{#if data.password}
				<Field
					label="Votre mot de passe"
					name="password"
					type="password"
					autocomplete="current-password"
					hint="Demandé au-delà de {data.threshold} destinataires : un envoi de masse ne se rattrape pas."
					required
				/>
			{/if}
			<div class={actions}>
				<Button disabled={data.stops.length > 0}>Envoyer à {data.counts.kept} adresses</Button>
				<Button variant="secondary" href="/communication/{data.id}">Retour au message</Button>
			</div>
			<p class="text-muted text-sm">
				Un message envoyé ne se modifie plus : on le duplique. Les personnes qui se désinscrivent
				pendant l’envoi sont écartées tout de suite.
			</p>
		</Form>
	{/if}
</Card>
