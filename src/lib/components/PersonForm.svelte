<script lang="ts">
	import { untrack } from 'svelte';
	import AddressFields from './AddressFields.svelte';
	import BillingFields from './BillingFields.svelte';
	import Button from './ui/Button.svelte';
	import Card from './ui/Card.svelte';
	import Field from './ui/Field.svelte';
	import Form from './ui/Form.svelte';
	import { useMounted } from './ui/mounted.svelte';
	import { actions } from './ui/styles';
	import { page } from '$app/state';

	interface Billing {
		name: string;
		kind: string;
		active: boolean;
		attention: string;
		siret: string;
		iban: string;
		notes: string;
		defaultCategoryId: number | null;
	}
	interface Props {
		cancel: string;
		/** The parts of the directory the person filling the form has access to */
		scope: { people: boolean; partners: boolean };
		categories: { id: number; label: string }[];
		/** Absent for a new contact */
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
			contact: Billing | null;
		};
	}

	let { person, cancel, scope, categories }: Props = $props();
	const mounted = useMounted();
	const typed = $derived((page.form?.values ?? {}) as Record<string, string>);
	const twin = $derived(page.form?.twin as { href: string; name: string } | undefined);
	let kind = $state(untrack(() => typed.kind ?? person?.kind ?? 'INDIVIDUAL'));
	// Without JavaScript every field is there, and the answer to the first question decides
	const individual = $derived(!mounted.current || kind === 'INDIVIDUAL');
	const organisation = $derived(!mounted.current || kind === 'ORGANISATION');
	const billing = $derived(person?.contact);
</script>

<Form>
	{#if twin}
		<div class="flex flex-col gap-3 rounded-xl bg-amber-50 p-4 text-amber-900">
			<p>
				« {twin.name} » existe déjà : est-ce le même contact ?
				<a href={twin.href} class="font-medium">Voir sa fiche</a>
			</p>
			<div>
				<Button variant="secondary" name="confirm" value="1">Créer quand même</Button>
			</div>
		</div>
	{/if}
	<Card title="Qui est-ce ?">
		<fieldset>
			<legend class="sr-only">Une personne ou une structure</legend>
			<div class="grid gap-4 sm:grid-cols-2">
				{#each [['INDIVIDUAL', 'Une personne', 'Adhérent, bénévole, client…'], ['ORGANISATION', 'Une structure', 'Entreprise, école, mairie, association…']] as [value, label, note] (value)}
					<label
						class="border-line has-checked:border-primary has-checked:bg-primary-soft flex cursor-pointer gap-3 rounded-xl border bg-white p-3"
					>
						<input type="radio" name="kind" {value} bind:group={kind} class="mt-1" />
						<span>
							<span class="block font-medium">{label}</span>
							<span class="text-muted block text-sm">{note}</span>
						</span>
					</label>
				{/each}
			</div>
		</fieldset>
		<div class="grid gap-4 sm:grid-cols-2">
			{#if individual}
				<Field label="Prénom" name="firstName" value={person?.firstName} />
				<Field
					label="Nom"
					name="lastName"
					value={person?.lastName}
					hint="L’un des deux suffit, le nom ou le prénom."
				/>
			{/if}
			{#if organisation}
				<Field
					label="Nom de la structure"
					name="organisationName"
					value={person?.organisationName}
				/>
				{#if scope.people}
					<Field
						label="Type de structure"
						name="organisationType"
						placeholder="Ex. École, entreprise, mairie"
						value={person?.organisationType}
					/>
				{/if}
			{/if}
		</div>
	</Card>
	<Card title="Coordonnées">
		<div class="grid gap-4 sm:grid-cols-2">
			<div class="grid sm:col-span-2">
				<Field label="Adresse e-mail" name="email" type="email" value={person?.email} />
			</div>
			<Field label="Mobile" name="mobile" format="phone" type="tel" value={person?.mobile} />
			<Field label="Téléphone" name="phone" format="phone" type="tel" value={person?.phone} />
			<AddressFields
				address={typed.address ?? person?.address}
				zipCode={typed.zipCode ?? person?.zipCode}
				city={typed.city ?? person?.city}
			/>
			{#if person}<Field label="Pays" name="country" value={person.country} />{/if}
		</div>
	</Card>
	{#if scope.partners}
		<Card title="Client ou fournisseur">
			<BillingFields {categories} contact={billing} />
			{#if billing}
				<div class="grid gap-4 sm:grid-cols-2">
					<Field
						label="Nom sur les factures"
						name="billingName"
						value={billing.name}
						hint="Il peut différer du nom de la fiche."
						required
					/>
					{#if billing.notes}
						<Field label="Note de facturation" name="notes" value={billing.notes} />
					{/if}
				</div>
			{/if}
		</Card>
	{/if}
	<Card title="Autres informations">
		{#if individual && scope.people}
			<div class="grid gap-4 sm:grid-cols-2">
				<Field
					label="Date de naissance"
					name="birthDate"
					type="date"
					value={person?.birthDate}
					hint="Elle distingue les homonymes et retrouve la personne à l’import."
				/>
				<Field label="N° de passeport voile" name="passportNumber" value={person?.passportNumber} />
			</div>
		{/if}
		<Field label="Note" name="note" multiline value={person?.note} />
	</Card>
	<div class={actions}>
		<Button>Enregistrer</Button>
		{#if !person}
			<Button variant="secondary" name="again" value="1">Enregistrer et en ajouter un autre</Button>
		{/if}
		<Button variant="secondary" href={cancel}>Annuler</Button>
	</div>
</Form>
