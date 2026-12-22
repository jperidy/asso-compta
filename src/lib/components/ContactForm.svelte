<script lang="ts">
	import { actions } from './ui/styles';
	import { contactKinds } from '#lib/domain/labels';
	import AddressFields from './AddressFields.svelte';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';
	import Form from './ui/Form.svelte';

	interface Props {
		categories: { id: number; label: string }[];
		cancel?: string;
		contact?: {
			name: string;
			kind: string;
			attention: string;
			address: string;
			zipCode: string;
			city: string;
			email: string;
			phone: string;
			siret: string;
			iban: string;
			notes: string;
			defaultCategoryId: number | null;
		};
	}

	let { categories, contact, cancel }: Props = $props();
</script>

<Form>
	<div class="grid gap-4 sm:grid-cols-2">
		<Field
			label="Nom"
			name="name"
			placeholder="Nom ou raison sociale"
			value={contact?.name}
			required
		/>
		<Field
			label="Type"
			name="kind"
			options={Object.entries(contactKinds)}
			value={contact?.kind ?? 'SUPPLIER'}
		/>
		<Field label="À l’attention de" name="attention" value={contact?.attention} />
		<AddressFields address={contact?.address} zipCode={contact?.zipCode} city={contact?.city} />
		<Field label="Adresse e-mail" name="email" type="email" value={contact?.email} />
		<Field label="Téléphone" name="phone" format="phone" type="tel" value={contact?.phone} />
		<Field label="SIRET" name="siret" format="siret" value={contact?.siret} />
		<Field label="IBAN" name="iban" format="iban" value={contact?.iban} />
		<Field
			label="Catégorie de dépense habituelle"
			name="defaultCategoryId"
			options={[['', 'Aucune'], ...categories.map((c): [number, string] => [c.id, c.label])]}
			value={contact?.defaultCategoryId}
		/>
	</div>
	<Field
		label="Notes"
		name="notes"
		placeholder="Ex. horaires, personne à joindre"
		multiline
		value={contact?.notes}
	/>
	<div class={actions}>
		<Button>Enregistrer</Button>
		{#if !contact}
			<Button variant="secondary" name="again" value="1">Enregistrer et en ajouter un autre</Button>
		{/if}
		{#if cancel}<Button href={cancel} variant="secondary">Annuler</Button>{/if}
	</div>
</Form>
