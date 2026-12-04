<script lang="ts">
	import AddressInput from './AddressInput.svelte';
	import Field from './ui/Field.svelte';

	interface Props {
		address?: string;
		zipCode?: string;
		city?: string;
		required?: boolean;
		french?: boolean;
	}

	let { address = '', zipCode = '', city = '', required, french }: Props = $props();

	// The fields are seeded once from the record being edited, then owned by the user
	// svelte-ignore state_referenced_locally
	const initial = { address, zipCode, city };
	let street = $state(initial.address);
	let postcode = $state(initial.zipCode);
	let town = $state(initial.city);
</script>

<AddressInput
	class="sm:col-span-2"
	label="Adresse"
	name="address"
	{required}
	bind:value={street}
	hint="Des adresses sont proposées par le service public de géocodage (IGN)."
	text={(chosen) => chosen.address}
	onchoose={(chosen) => {
		postcode = chosen.zipCode;
		town = chosen.city;
	}}
/>
<Field
	label="Code postal"
	name="zipCode"
	{required}
	format={french ? 'zip' : 'foreignZip'}
	bind:value={postcode}
/>
<Field label="Ville" name="city" {required} bind:value={town} />
