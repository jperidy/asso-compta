<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={[`/communication/${data.id}/destinataires`, 'Vérifier les adresses']}
	title="Ajouter une personne"
/>

<Card title="Chercher dans les adhérents et clients">
	<form method="GET" class="flex flex-wrap items-end gap-3">
		<Field label="Nom, prénom ou adresse" name="q" value={data.q} />
		<Button variant="secondary">Chercher</Button>
	</form>
	{#if data.q}
		<ul class="divide-line divide-y">
			{#each data.found as person (person.id)}
				<li class="flex flex-wrap items-center justify-between gap-2 py-2">
					<span>
						{person.name} <span class="text-muted text-sm">{person.email || 'sans adresse'}</span>
					</span>
					{#if person.email}
						<Form action="?/person" class="contents">
							<input type="hidden" name="personId" value={person.id} />
							<Button variant="secondary">Ajouter {person.name}</Button>
						</Form>
					{/if}
				</li>
			{:else}
				<li class="text-muted py-2">Personne ne correspond.</li>
			{/each}
		</ul>
	{/if}
</Card>

<Card
	title="Ou une adresse saisie à la main"
	description="L’adresse est vérifiée. Une personne désinscrite ne peut pas être ajoutée."
>
	<Form action="?/email">
		<Field label="Adresse e-mail" name="email" type="email" required />
		<Field label="Nom (facultatif)" name="name" />
		<div class={actions}>
			<Button>Ajouter cette adresse</Button>
			<Button variant="secondary" href="/communication/{data.id}/destinataires">Annuler</Button>
		</div>
	</Form>
</Card>
