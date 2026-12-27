<script lang="ts">
	import Field from '../ui/Field.svelte';

	interface Props {
		values: {
			name: string;
			email: string;
			personId: number | null;
			hidden: boolean;
			summary: boolean;
		};
		contacts: { id: number; name: string }[];
		/** The name and the address come from an account or an employee record */
		linked?: boolean;
		hasAccount?: boolean;
	}

	let { values, contacts, linked = false, hasAccount = false }: Props = $props();
</script>

<div class="grid gap-4 sm:grid-cols-2">
	{#if linked}
		<input type="hidden" name="name" value={values.name} />
	{:else}
		<Field label="Prénom et nom" name="name" required maxlength={150} value={values.name} />
	{/if}
	{#if hasAccount}
		<input type="hidden" name="email" value={values.email} />
	{:else}
		<Field
			label="Adresse e-mail"
			name="email"
			type="email"
			value={values.email}
			hint="Facultative : elle sert à envoyer le résumé de la semaine."
		/>
	{/if}
	<Field
		label="Fiche dans Contacts"
		name="personId"
		options={[['', 'Aucune'], ...contacts.map((c): [number, string] => [c.id, c.name])]}
		value={values.personId ?? ''}
		hint="Facultative."
	/>
</div>
<label class="flex min-h-11 items-center gap-2">
	<input type="checkbox" name="summary" checked={values.summary} />
	Reçoit le résumé de la semaine par e-mail
</label>
<label class="flex min-h-11 items-center gap-2">
	<input type="checkbox" name="hidden" checked={values.hidden} />
	Ne plus proposer cette personne dans les listes
</label>
