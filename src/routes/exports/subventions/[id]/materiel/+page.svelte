<script lang="ts">
	import { page } from '$app/state';
	import { actions, fullControl } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const back = $derived(carry(`/exports/subventions/${data.grant.id}`));
	const ticked = $derived(page.form?.lists?.asset as string[] | undefined);
	const typed = (id: number) => page.form?.values?.[`amount${id}`] as string | undefined;
</script>

<PageHeader back={[back, data.grant.label]} title="Matériel financé par la subvention" />

<Card>
	<p>
		Cochez les biens que cette aide de <Money cents={data.grant.amountCents} /> a payés. Reprenez les
		montants de la décision du financeur ; un montant laissé vide prend sa part du reste, en proportion
		de la valeur des biens.
	</p>
	{#if data.assets.length}
		<Form>
			<ul class="divide-line divide-y" aria-label="Biens de l’inventaire">
				{#each data.assets as asset (asset.id)}
					<li class="flex flex-wrap items-center justify-between gap-3 py-2">
						<label class="flex min-w-0 flex-1 items-start gap-2">
							<input
								type="checkbox"
								name="asset"
								value={asset.id}
								class="mt-1"
								checked={ticked ? ticked.includes(String(asset.id)) : asset.partCents !== null}
							/>
							<span>
								{asset.label}
								<span class="text-muted block text-sm">
									{asset.date ? formatDate(asset.date) : 'Sans date'} ·
									{asset.years ? `${asset.years} ans` : 'non amorti'} ·
									<Money cents={asset.amountCents} />
									{#if asset.roomCents !== asset.amountCents}
										· reste à financer <Money cents={asset.roomCents} />
									{/if}
								</span>
							</span>
						</label>
						<input
							name="amount{asset.id}"
							inputmode="decimal"
							class={[fullControl, 'sm:max-w-40']}
							placeholder="Montant (€)"
							aria-label="Montant payé pour {asset.label}, en euros"
							value={typed(asset.id) ??
								(asset.partCents === null ? '' : toDecimalString(asset.partCents))}
						/>
					</li>
				{/each}
			</ul>
			<div class={actions}>
				<Button>Enregistrer le matériel</Button>
				<Button href={back} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{:else}
		<p class="text-muted">
			Aucune valeur dans l’inventaire. <a href="/inventaire/valeurs">Ouvrir les valeurs</a>
		</p>
	{/if}
</Card>
