<script lang="ts">
	import { button } from '#lib/components/ui/styles';
	import Field from '#lib/components/ui/Field.svelte';
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatEuros, toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const o = $derived(data.organization);
</script>

<PageHeader
	title="Contrôle du prix"
	description="Sert à vérifier qu’un devis couvre bien vos coûts. Rien de tout cela n’apparaît sur les documents."
/>
<SettingsNav />

<Card title="Coût du personnel">
	<div class="bg-primary-soft rounded-xl p-4 text-sm">
		<p>
			<strong>Part du temps facturée :</strong> une personne n’est pas occupée à 100 % par des prestations
			que vous facturez. Réunions, administration, entretien du matériel et congés sont payés mais non
			facturés.
		</p>
		<p class="mt-2">
			Avec 50 %, une heure vendue doit financer deux heures payées. Exemple : un coût chargé de 20 €
			par heure devient 40 € dans le calcul du prix. Estimez la part réelle de chacun : 100 % pour
			un intervenant payé uniquement pendant les prestations.
		</p>
	</div>
	{#if data.staff.length}
		<ul class="divide-line divide-y">
			{#each data.staff as person (person.id)}
				<li>
					<Form
						action="?/removeStaff"
						class="flex flex-wrap items-center justify-between gap-3 py-3"
					>
						<span>
							<strong>{person.name}</strong> : {formatEuros(person.hourlyCostCents)} / h,
							{person.billedSharePercent} % facturé
						</span>
						<input type="hidden" name="staff" value={person.id} />
						<button class={button} aria-label="Retirer {person.name}">Retirer</button>
					</Form>
				</li>
			{/each}
		</ul>
	{/if}
	<Form action="?/addStaff">
		<div class="grid items-start gap-4 sm:grid-cols-3">
			<Field label="Nom ou fonction" name="staffName" required />
			<Field
				label="Coût horaire chargé (€)"
				name="hourlyCost"
				format="decimal"
				hint="Salaire et cotisations"
				required
			/>
			<Field
				label="Part du temps facturée (%)"
				name="billedShare"
				format="integer"
				value="50"
				required
			/>
		</div>
		<div><Button variant="secondary">Ajouter</Button></div>
	</Form>
</Card>

<Card title="Autres coûts et marge">
	<Form action="?/costing">
		<div class="grid items-start gap-4 sm:grid-cols-2">
			<Field
				label="Heures travaillées par jour"
				name="hoursPerDay"
				format="decimal"
				value={toDecimalString(o.hoursPerDayHundredths)}
			/>
			<Field
				label="Marge (%)"
				name="margin"
				format="decimal"
				hint="Ajoutée au coût de revient"
				value={toDecimalString(o.marginBasisPoints)}
			/>
			<Field
				label="Frais de structure annuels (€)"
				name="annualOverhead"
				format="decimal"
				hint="Loyer, assurance, comptable…"
				value={toDecimalString(o.annualOverheadCents)}
			/>
			<Field
				label="Autres coûts annuels (€)"
				name="annualOtherCosts"
				format="decimal"
				value={toDecimalString(o.annualOtherCostsCents)}
			/>
			<Field
				label="Valeur du matériel (€)"
				name="equipmentValue"
				format="decimal"
				value={toDecimalString(o.equipmentValueCents)}
			/>
			<Field
				label="Durée d’amortissement (années)"
				name="equipmentYears"
				format="integer"
				hint="Durée avant remplacement"
				value={o.equipmentYears}
			/>
			<Field
				label="Jours d’utilisation par an"
				name="equipmentDaysPerYear"
				format="integer"
				value={o.equipmentDaysPerYear}
			/>
		</div>
		<div><Button>Enregistrer</Button></div>
	</Form>
</Card>
