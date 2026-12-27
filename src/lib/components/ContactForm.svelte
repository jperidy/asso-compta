<script lang="ts">
	import { actions } from './ui/styles';
	import BillingFields from './BillingFields.svelte';
	import AddressFields from './AddressFields.svelte';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';
	import Form from './ui/Form.svelte';

	interface Props {
		categories: { id: number; label: string }[];
		cancel: string;
		contact: {
			name: string;
			kind: string;
			active: boolean;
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
			value={contact.name}
			required
		/>
		<AddressFields address={contact.address} zipCode={contact.zipCode} city={contact.city} />
		<Field label="Adresse e-mail" name="email" type="email" value={contact.email} />
		<Field label="Téléphone" name="phone" format="phone" type="tel" value={contact.phone} />
	</div>
	<BillingFields {categories} {contact} />
	<Field
		label="Notes"
		name="notes"
		placeholder="Ex. horaires, personne à joindre"
		multiline
		value={contact.notes}
	/>
	<div class={actions}>
		<Button>Enregistrer</Button>
		<Button href={cancel} variant="secondary">Annuler</Button>
	</div>
</Form>
