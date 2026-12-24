<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, origin } from '#lib/components/origin';
	import { originLabel, withOrigin } from '#lib/domain/navigation';
	import { formatDate } from '#lib/domain/dates';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const mounted = useMounted();
	// svelte-ignore state_referenced_locally
	let chosen = $state(data.target);
	const back = $derived(origin() ?? '/inventaire/affectations');
	// Back from the creation of an equipment, this page opens with it chosen
	const newEquipmentHref = $derived.by(() => {
		const params = new SvelteURLSearchParams(page.url.search);
		params.set('cible', 'eNEW');
		return withOrigin('/inventaire/nouveau', `${page.url.pathname}?${params}`);
	});
	const backLabel = $derived(origin() ? originLabel(back) : 'Coûts rattachés');
</script>

<PageHeader
	back={[back, backLabel]}
	title="Rattacher une dépense"
	description="Mettez tout ou partie d’une dépense sur du matériel, un ensemble, un parc ou une famille."
/>

{#if data.step === 'choose'}
	<Card title="1. Quelle dépense ?">
		<FilterForm submit="Chercher">
			<Field label="Chercher une dépense" name="q" value={data.search} type="search" />
			{#if data.target}<input type="hidden" name="cible" value={data.target} />{/if}
		</FilterForm>
		{#if data.found.length === 0}
			<p class="text-muted">
				Aucune dépense à rattacher. Seules les catégories cochées « Peut être rattachée à du
				matériel » (réglages des catégories) sont proposées, ainsi que les débits bancaires sans
				dépense.
			</p>
		{:else}
			<ul class="divide-line divide-y">
				{#each data.found as each (each.key)}
					<li class="flex flex-wrap items-baseline justify-between gap-2 py-2">
						<span>
							<a
								href={carry(
									`/inventaire/affectations/nouvelle?${
										each.purchaseId
											? `depense=${each.purchaseId}`
											: `mouvement=${each.transactionId}`
									}&categorie=${each.categoryId}${data.target ? `&cible=${data.target}` : ''}`
								)}
							>
								{each.label}
							</a>
							<span class="text-muted block text-xs">
								{formatDate(each.date)} - {each.purchaseId ? each.category : 'Débit bancaire'}
							</span>
						</span>
						<span>
							reste <Money cents={each.remainingCents} /> sur <Money cents={each.totalCents} />
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</Card>
{:else}
	<Card title={data.info ? data.info.label : 'Dépense'}>
		{#if data.problem}
			<p role="alert">{data.problem}</p>
			<div class={actions}>
				<Button href={back} variant="secondary">Revenir à {backLabel}</Button>
			</div>
		{:else if data.info}
			{#if data.lineLabel}<p>Ligne de la facture : <strong>{data.lineLabel}</strong></p>{/if}
			<p>
				Reste à rattacher : <strong><Money cents={data.info.remainingCents} /></strong> sur
				<Money cents={data.info.totalCents} />.
			</p>
			<Form>
				<input type="hidden" name="purchaseId" value={data.source.purchaseId ?? ''} />
				<input type="hidden" name="transactionId" value={data.source.transactionId ?? ''} />
				{#if data.categories.length}
					<Field
						label="Catégorie de la dépense"
						name="categoryId"
						options={data.categories.map((c) => [c.id, c.label])}
						value={data.source.categoryId}
					/>
				{:else}
					<input type="hidden" name="categoryId" value={data.source.categoryId} />
				{/if}
				<Field
					label="Rattacher à"
					name="target"
					options={[
						['', 'Choisir un équipement, un ensemble, un parc ou une famille…'],
						['s0', 'Sélection : plusieurs matériels, à cocher ci-dessous'],
						...data.targetOptions
					]}
					bind:value={chosen}
					required
				/>
				<p class="text-sm">
					Vous ne le trouvez pas ?
					<a href={newEquipmentHref}>Créer un équipement</a>
					(vous revenez ici avec lui choisi).
				</p>
				{#if !mounted.current || chosen === 's0'}
					<EquipmentPicker
						equipment={data.equipment}
						selected={[]}
						groups={data.groups}
						legend="Matériels de la sélection"
						hint="Utilisé seulement si vous choisissez « Sélection » ci-dessus : le montant est réparti entre les matériels cochés."
					/>
				{/if}
				<Field
					label="Montant à rattacher (€)"
					name="amount"
					format="decimal"
					value={toDecimalString(data.suggestedCents)}
					hint="Par défaut, le montant de la ligne ; réduisez-le pour n’en rattacher qu’une partie."
					required
				/>
				<Field
					label="Répartition entre les équipements"
					name="mode"
					options={[
						['equal', 'À parts égales'],
						['value', 'Au prorata de la valeur']
					]}
					value="equal"
					hint="Sans effet pour une seule fiche. Vous pourrez ensuite ajuster à la main."
				/>
				<Field label="Précision (facultatif)" name="label" maxlength={500} />
				<div class={actions}>
					{#if data.ligne}<input type="hidden" name="ligne" value={data.ligne} />{/if}
					<Button>Rattacher</Button>
					{#if data.source.purchaseId}
						<Button name="next" value="line" variant="secondary">
							Rattacher et passer à la ligne suivante
						</Button>
					{/if}
					<Button href={back} variant="secondary">Annuler</Button>
				</div>
			</Form>
		{/if}
	</Card>
{/if}
