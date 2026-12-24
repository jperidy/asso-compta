<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { origin } from '#lib/components/origin';
	import { kindNames, targetKey } from '#lib/domain/allocation';
	import { toDecimalString } from '#lib/domain/money';
	import { originLabel } from '#lib/domain/navigation';

	let { data } = $props();
	const mounted = useMounted();
	// svelte-ignore state_referenced_locally
	let chosen = $state(data.target);
	const row = $derived(data.allocation);
	const back = $derived(origin() ?? `/inventaire/affectations/${row.id}`);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : 'Coût rattaché']}
	title="Modifier le rattachement"
	description="{row.category} - {row.purchase?.label ?? row.transaction?.label}"
/>

<Card>
	<Form action="?/save">
		{#key row.id}
			<Field
				label="Montant rattaché (€)"
				name="amount"
				format="decimal"
				value={toDecimalString(row.amountCents)}
				required
			/>
			<div class="flex flex-col gap-1.5">
				<label for="target" class="text-sm font-medium">Rattacher à</label>
				<select
					id="target"
					name="target"
					bind:value={chosen}
					class="border-line rounded-md border px-3 py-2"
					required
				>
					<option value="s0" selected={data.target === 's0'}>
						Sélection : plusieurs matériels, à cocher ci-dessous
					</option>
					{#each data.targets as group (group.kind)}
						<optgroup label={kindNames[group.kind]}>
							{#each group.items as item (item.id)}
								{@const key = targetKey(group.kind, item.id)}
								<option value={key} selected={key === data.target}>{item.name}</option>
							{/each}
						</optgroup>
					{/each}
				</select>
			</div>
			{#if !mounted.current || chosen === 's0'}
				<EquipmentPicker
					equipment={data.equipment}
					selected={row.targetKind === 'SELECTION'
						? row.shares.map((share) => share.equipmentId)
						: []}
					groups={data.groups}
					legend="Matériels de la sélection"
					hint="Utilisé seulement si la cible est « Sélection » : le montant est réparti entre les matériels cochés."
				/>
			{/if}
			<Field
				label="Répartition entre les équipements"
				name="mode"
				options={[
					['equal', 'À parts égales'],
					['value', 'Au prorata de la valeur']
				]}
				value="equal"
				hint="Enregistrer répartit de nouveau le montant selon le contenu actuel de la cible."
			/>
			<Field label="Précision (facultatif)" name="label" value={row.label} maxlength={500} />
		{/key}
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

<Card title="Supprimer">
	<Confirm
		action="?/remove"
		label="Supprimer le rattachement"
		explanation="La dépense reste telle quelle ; sa part redevient à rattacher."
	/>
</Card>
