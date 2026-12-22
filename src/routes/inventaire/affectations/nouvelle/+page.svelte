<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import { formatDate } from '#lib/domain/dates';
	import { kindNames, targetKey } from '#lib/domain/allocation';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const back = $derived(origin() ?? '/inventaire/affectations');
	const backLabel = $derived(origin() ? originLabel(back) : 'Coûts affectés');
</script>

<PageHeader
	back={[back, backLabel]}
	title="Affecter une dépense"
	description="Mettez tout ou partie d’une dépense sur du matériel, un ensemble, une flotte ou une famille."
/>

{#if data.step === 'choose'}
	<Card title="1. Quelle dépense ?">
		<FilterForm submit="Chercher">
			<Field label="Chercher une dépense" name="q" value={data.search} type="search" />
			{#if data.target}<input type="hidden" name="cible" value={data.target} />{/if}
		</FilterForm>
		{#if data.found.length === 0}
			<p class="text-muted">
				Aucune dépense à affecter. Seules les natures cochées « Peut être affectée à du matériel »
				(réglages des catégories) sont proposées, ainsi que les débits bancaires sans dépense.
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
				<Button href={back} variant="secondary">Retour</Button>
			</div>
		{:else if data.info}
			<p>
				Reste à affecter : <strong><Money cents={data.info.remainingCents} /></strong> sur
				<Money cents={data.info.totalCents} />.
			</p>
			<Form>
				<input type="hidden" name="purchaseId" value={data.source.purchaseId ?? ''} />
				<input type="hidden" name="transactionId" value={data.source.transactionId ?? ''} />
				{#if data.categories.length}
					<Field
						label="Nature de la dépense"
						name="categoryId"
						options={data.categories.map((c) => [c.id, c.label])}
						value={data.source.categoryId}
					/>
				{:else}
					<input type="hidden" name="categoryId" value={data.source.categoryId} />
				{/if}
				<div class="flex flex-col gap-1.5">
					<label for="target" class="text-sm font-medium">Affecter à</label>
					<select
						id="target"
						name="target"
						class="border-line rounded-md border px-3 py-2"
						required
					>
						<option value="">Choisir…</option>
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
					label="Montant à affecter (€)"
					name="amount"
					format="decimal"
					value={toDecimalString(data.info.remainingCents)}
					hint="Par défaut, tout ce qui reste ; réduisez-le pour n’affecter qu’une partie."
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
					<Button>Affecter</Button>
					<Button href={back} variant="secondary">Annuler</Button>
				</div>
			</Form>
		{/if}
	</Card>
{/if}
