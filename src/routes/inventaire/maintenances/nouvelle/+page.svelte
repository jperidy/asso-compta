<script lang="ts">
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { origin } from '#lib/components/origin';
	import { actions } from '#lib/components/ui/styles';
	import { plannedKinds } from '#lib/domain/inventory';
	import { originLabel } from '#lib/domain/navigation';

	let { data } = $props();
	const back = $derived(origin() ?? '/inventaire/maintenances');
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : 'Maintenances']}
	title="Planifier une maintenance"
	description="Elle est notée au journal de chaque matériel, et rappelée 30 jours avant."
/>

<Card>
	<Form>
		{#if data.report}<input type="hidden" name="report" value={data.report} />{/if}
		<div class="grid items-start gap-4 sm:grid-cols-2">
			<div class="sm:col-span-2">
				<Field
					label="Ce qu’il faudra faire"
					name="label"
					placeholder="Ex. Révision du moteur"
					value={data.label}
					required
					maxlength={450}
				/>
			</div>
			<Field label="Date prévue" name="date" type="date" min={data.today} required />
			<Field
				label="Nature"
				name="kind"
				options={Object.entries(plannedKinds)}
				value="MAINTENANCE"
			/>
		</div>
		<EquipmentPicker
			equipment={data.equipment}
			selected={data.selected}
			groups={data.groups}
			legend="Matériel concerné"
			hint={data.selected.length
				? 'Cette maintenance concerne le matériel coché. Vous pouvez en ajouter d’autres.'
				: 'Un ou plusieurs matériels, ou tout un parc, un ensemble ou une famille.'}
		/>
		<Field label="Précisions" name="notes" placeholder="Ex. prestataire, pièces" multiline />
		<div class={actions}>
			<Button>Planifier</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
