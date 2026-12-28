<script lang="ts">
	import Field from '#lib/components/ui/Field.svelte';
	import { today } from '#lib/domain/dates';

	// The last December that is over, or the one going on
	const now = today();
	const year = Number(now.slice(0, 4)) - (now.slice(5, 7) === '12' ? 0 : 1);

	let {
		accounts,
		employee
	}: {
		accounts: { id: number; name: string }[];
		employee?: {
			name: string;
			userId: number | null;
			active: boolean;
			leaveBalanceHundredths: number;
			leaveBalanceDate: string;
		};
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
<fieldset class="flex flex-col gap-3">
	<legend class="mb-1 font-medium">Solde de congés repris (facultatif)</legend>
	<p class="text-muted text-sm">
		Le solde du bulletin de paie, quand les congés d’avant n’ont pas tous été saisis ici. Ceux pris
		jusqu’à cette date ne sont plus décomptés. Vide : tout se calcule depuis le contrat.
	</p>
	<div class="grid gap-4 sm:grid-cols-2">
		<Field
			label="Solde, en jours"
			name="leaveBalance"
			value={employee?.leaveBalanceDate
				? String(employee.leaveBalanceHundredths / 100).replace('.', ',')
				: ''}
			hint="Par exemple 12, ou -9 si la personne en a pris trop."
		/>
		<Field
			label="Au"
			name="leaveBalanceDate"
			type="date"
			value={employee?.leaveBalanceDate || `${year}-12-31`}
			hint="Au dernier jour de la période des congés, il s’ajoute aux jours de la suivante."
		/>
	</div>
</fieldset>
<label class="flex gap-3">
	<input type="checkbox" name="active" checked={employee?.active ?? true} />
	<span>Fait partie de l’équipe</span>
</label>
