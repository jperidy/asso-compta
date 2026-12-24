<script lang="ts">
	import { actions } from './ui/styles';
	import AddressFields from './AddressFields.svelte';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';
	import Form from './ui/Form.svelte';

	interface Props {
		cancel: string;
		person?: {
			kind: string;
			organisationType: string;
			organisationName: string;
			lastName: string;
			firstName: string;
			birthDate: string;
			email: string;
			mobile: string;
			phone: string;
			address: string;
			zipCode: string;
			city: string;
			country: string;
			passportNumber: string;
			note: string;
		};
	}

	let { person, cancel }: Props = $props();
</script>

<Form>
	<div class="grid gap-4 sm:grid-cols-2">
		<Field
			label="Qui est-ce ?"
			name="kind"
			options={[
				['INDIVIDUAL', 'Une personne'],
				['ORGANISATION', 'Une structure (école, entreprise, mairie…)']
			]}
			value={person?.kind ?? 'INDIVIDUAL'}
		/>
		<div></div>
		<Field label="Nom" name="lastName" value={person?.lastName} />
		<Field label="Prénom" name="firstName" value={person?.firstName} />
		<Field
			label="Date de naissance"
			name="birthDate"
			type="date"
			value={person?.birthDate}
			hint="Elle sert à retrouver la personne à l’import ; elle n’apparaît pas dans les listes."
		/>
		<Field label="N° de passeport voile" name="passportNumber" value={person?.passportNumber} />
		<Field
			label="Nom de la structure"
			name="organisationName"
			value={person?.organisationName}
			hint="Seulement pour une structure."
		/>
		<Field
			label="Type de structure"
			name="organisationType"
			value={person?.organisationType}
			hint="École, entreprise, mairie…"
		/>
		<Field label="Adresse e-mail" name="email" type="email" value={person?.email} />
		<Field label="Mobile" name="mobile" format="phone" type="tel" value={person?.mobile} />
		<Field label="Téléphone" name="phone" format="phone" type="tel" value={person?.phone} />
		<AddressFields address={person?.address} zipCode={person?.zipCode} city={person?.city} />
		<Field label="Pays" name="country" value={person?.country} />
	</div>
	<Field label="Note" name="note" multiline value={person?.note} />
	<div class={actions}>
		<Button>Enregistrer</Button>
		<Button variant="secondary" href={cancel}>Annuler</Button>
	</div>
</Form>
