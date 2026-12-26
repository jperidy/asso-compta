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
	back={[`/adherents/${data.person.id}`, data.person.name]}
	title="Foyer de {data.person.name}"
/>
<Card
	description="Un foyer regroupe les personnes d’une même famille pour les voir ensemble. Chacune garde son titre et sa catégorie."
>
	<Form>
		<Field
			label="Rejoindre un foyer existant"
			name="household"
			options={[
				['', 'Créer un nouveau foyer'],
				...data.households.map((h): [number, string] => [h.id, h.name])
			]}
			value={data.person.householdId ?? ''}
		/>
		<Field
			label="Nom du nouveau foyer"
			name="name"
			value={data.person.lastName ? `Famille ${data.person.lastName}` : ''}
			hint="Seulement pour un nouveau foyer."
		/>
		<fieldset class="flex flex-col gap-2">
			<legend class="font-medium">Ajouter ces personnes au foyer</legend>
			{#each data.likely as other (other.id)}
				<label class="flex items-center gap-2">
					<input type="checkbox" name="with" value={other.id} checked={!other.householdId} />
					{other.name}{#if other.householdId}<span class="text-muted ml-1.5 text-sm">
							(déjà dans un foyer : elle le quitterait)
						</span>{/if}
				</label>
			{:else}
				<p class="text-muted">
					Aucune personne proche trouvée (même nom, même adresse e-mail ou même payeur).
				</p>
			{/each}
		</fieldset>
		<div class={actions}>
			<Button>Enregistrer le foyer</Button>
			<Button variant="secondary" href="/adherents/{data.person.id}">Annuler</Button>
		</div>
	</Form>
</Card>
