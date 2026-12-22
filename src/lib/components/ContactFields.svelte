<script lang="ts">
	import { page } from '$app/state';
	import AddressFields from './AddressFields.svelte';
	import Field from './ui/Field.svelte';
	import Icon from './ui/Icon.svelte';

	interface Props {
		contacts: { id: number; name: string }[];
		value?: string | number;
		noun: string;
	}

	let { contacts, value = $bindable(''), noun }: Props = $props();

	const lower = $derived(noun.toLowerCase());
	const fresh = $derived(lower === 'adhérent' ? 'nouvel' : 'nouveau');
	const submitted = $derived((page.form?.values ?? {}) as Record<string, string>);
</script>

<Field
	label={noun}
	name="contactId"
	options={[
		['', 'Choisir dans la liste'],
		...contacts.map((c): [number, string] => [c.id, c.name])
	]}
	bind:value
/>
<details class="border-line rounded-xl border" open={Boolean(submitted.newContact)}>
	<summary class="text-primary flex cursor-pointer items-center gap-2 px-4 py-3 font-medium">
		<Icon name="plus" /> Ajouter un {fresh}
		{lower}
	</summary>
	<div class="border-line grid items-start gap-4 border-t p-4 sm:grid-cols-2">
		<Field label="Nom du {fresh} {lower}" name="newContact" value={submitted.newContact} />
		<Field label="À l’attention de" name="attention" value={submitted.attention} />
		<AddressFields address={submitted.address} zipCode={submitted.zipCode} city={submitted.city} />
		<Field label="Adresse e-mail" name="email" type="email" value={submitted.email} />
		<Field label="Téléphone" name="phone" format="phone" type="tel" value={submitted.phone} />
		<p class="text-muted text-sm sm:col-span-2">
			Seul le nom est nécessaire. La fiche reste modifiable dans « Contacts ».
		</p>
	</div>
</details>
