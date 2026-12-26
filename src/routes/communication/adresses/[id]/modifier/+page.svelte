<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={[data.list, 'Adresses']} title="Modifier une adresse" />
<Card>
	<div class="flex flex-col gap-4">
		<p>
			Adresse actuelle : <strong class="break-all">{data.email}</strong>
			{#if data.reason}<span class="text-muted block text-sm">{data.reason}</span>{/if}
		</p>
		{#if data.strangers}
			<p class="rounded-lg bg-amber-50 p-3 text-amber-900">
				Ces personnes ne semblent pas de la même famille. Enregistrer ici leur donnerait à toutes la
				même nouvelle adresse : corrigez plutôt chaque fiche. Tant que l’adresse est douteuse, elle
				ne reçoit rien.
			</p>
		{/if}
		{#if data.people.length}
			<div>
				<p>La correction s’applique à la fiche de :</p>
				<ul class="list-disc pl-6">
					{#each data.people as person (person.id)}
						<li><a href="/adherents/{person.id}">{person.name}</a></li>
					{/each}
				</ul>
			</div>
		{:else}
			<p>Aucune fiche d’adhérent n’a cette adresse : seuls les messages en préparation changent.</p>
		{/if}
		{#if data.account}
			<p>
				{data.account} se connecte à l’application avec cette adresse : son compte ne change pas ici.
			</p>
		{/if}
		<Form>
			<!-- Not type="email": the browser would refuse the accents before saying what is wrong -->
			<Field
				label="Nouvelle adresse"
				name="email"
				inputmode="email"
				autocomplete="off"
				value={data.suggestion || data.byName || data.email}
				required
				hint={data.suggestion
					? 'Correction proposée : vérifiez-la avant d’enregistrer.'
					: data.byName
						? 'Correction proposée d’après le nom de la personne, qui peut lui-même être mal écrit : vérifiez-la avant d’enregistrer.'
						: undefined}
			/>
			<div class={actions}>
				<Button>Enregistrer</Button>
				<Button variant="secondary" href={data.list}>Annuler</Button>
			</div>
		</Form>
	</div>
</Card>
