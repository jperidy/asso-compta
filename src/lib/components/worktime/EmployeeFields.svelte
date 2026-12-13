<script lang="ts">
	import Field from '#lib/components/ui/Field.svelte';

	let {
		accounts,
		employee
	}: {
		accounts: { id: number; name: string }[];
		employee?: { name: string; userId: number | null; active: boolean };
	} = $props();
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<Field label="Prénom et nom" name="name" value={employee?.name} required />
	<Field
		label="Son compte dans l’application"
		name="userId"
		hint="Pour qu’elle saisisse ses heures elle-même."
		options={[['', 'Aucun'], ...accounts.map((a) => [a.id, a.name] as [number, string])]}
		value={employee?.userId ?? ''}
	/>
</div>
<label class="flex gap-3">
	<input type="checkbox" name="active" checked={employee?.active ?? true} />
	<span>Fait partie de l’équipe</span>
</label>
