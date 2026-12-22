<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { origin } from '#lib/components/origin';
	import { kindNames, targetKey } from '#lib/domain/allocation';
	import { toDecimalString } from '#lib/domain/money';
	import { originLabel } from '#lib/domain/navigation';

	let { data } = $props();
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
				<select id="target" name="target" class="border-line rounded-md border px-3 py-2" required>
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
