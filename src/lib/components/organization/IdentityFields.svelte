<script lang="ts">
	import AddressFields from '../AddressFields.svelte';
	import Field from '../ui/Field.svelte';

	let { organization: o }: { organization: Record<string, unknown> } = $props();

	const fields = [
		['email', 'Adresse e-mail', true, 'email'],
		['phone', 'Téléphone', false, 'phone'],
		['siret', 'SIRET', false, 'siret'],
		['apeCode', 'Code APE', false, 'ape'],
		['extraRegistration', 'Autre agrément ou numéro', false, undefined],
		['rna', 'Numéro RNA (reçus fiscaux)', false, undefined],
		['purpose', 'Objet de l’association (reçus fiscaux)', false, undefined]
	] as const;
</script>

<div class="grid items-start gap-4 sm:grid-cols-2">
	<Field
		label="Nom de l’association"
		name="name"
		placeholder="Ex. Association de voile de la baie"
		value={String(o.name ?? '')}
		required
	/>
	<AddressFields
		address={String(o.address ?? '')}
		zipCode={String(o.zipCode ?? '')}
		city={String(o.city ?? '')}
		required
		french
	/>
	{#each fields as [name, label, required, kind] (name)}
		<Field
			{label}
			{name}
			{required}
			type={kind === 'email' ? 'email' : undefined}
			format={kind === 'email' ? undefined : kind}
			value={String(o[name] ?? '')}
		/>
	{/each}
</div>
