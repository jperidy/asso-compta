<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';

	let { data, form } = $props();
	const proposals = $derived(
		form?.proposals
			? { proposals: form.proposals, options: form.options ?? [], skipped: form.skipped ?? 0 }
			: null
	);
	const names = {
		exact: 'Correspondance sûre',
		probable: 'À confirmer',
		none: 'Aucune correspondance'
	};
</script>

<PageHeader
	back={['/inventaire/valeurs', 'Valeurs et amortissements']}
	title="Rapprocher avec le fichier du cabinet"
	description="Le cabinet numérote ses immobilisations à sa façon. En indiquant, pour chaque ligne de son fichier, la valeur de l’inventaire qui lui correspond, l’export pour le bilan reprend ses numéros : il retrouve chaque ligne, et voit ce qui a été ajouté ou sorti."
/>

{#if data.state.total}
	<p class="rounded-xl border border-slate-300 bg-white p-4">
		{data.state.total} ligne(s) du cabinet déjà enregistrée(s), dont {data.state.unmatched} sans correspondance.
		Charger un nouveau fichier met à jour les lignes qui ont la même référence.
	</p>
{/if}

{#if proposals}
	<Card
		title="Vérifiez les correspondances"
		description="{proposals.proposals.length} ligne(s) lues{proposals.skipped
			? `, ${proposals.skipped} ligne(s) ignorées (titres, totaux, notes)`
			: ''}. Plusieurs lignes du cabinet peuvent correspondre à une même valeur. Une ligne sans correspondance est signalée « à vérifier » au cabinet."
	>
		<Form action="?/save">
			<input type="hidden" name="count" value={proposals.proposals.length} />
			<ul class="divide-line divide-y">
				{#each proposals.proposals as item, index (item.line.reference)}
					<li class="flex flex-col gap-2 py-3">
						<input type="hidden" name="reference-{index}" value={item.line.reference} />
						<input type="hidden" name="account-{index}" value={item.line.accountCode} />
						<input type="hidden" name="label-{index}" value={item.line.label} />
						<input type="hidden" name="date-{index}" value={item.line.date} />
						<input type="hidden" name="amount-{index}" value={item.line.amountCents} />
						<p>
							<strong>{item.line.reference}</strong> · {item.line.label}
							<span class="text-muted block text-sm">
								{formatDate(item.line.date)} · {formatEuros(item.line.amountCents)} · compte {item
									.line.accountCode}
							</span>
						</p>
						<label class="flex flex-col gap-1">
							<span class="text-sm font-medium">
								Valeur de l’inventaire ({item.known ? 'déjà rapprochée' : names[item.confidence]})
							</span>
							<select
								name="match-{index}"
								class="border-line h-11 w-full rounded-lg border bg-white px-2"
							>
								<option value="">Aucune</option>
								{#each proposals.options as option (option.id)}
									<option value={option.id} selected={option.id === item.id}>
										{formatDate(option.date)} · {option.label} · {formatEuros(option.amountCents)}
									</option>
								{/each}
							</select>
						</label>
					</li>
				{/each}
			</ul>
			<div class={actions}>
				<Button>Enregistrer le rapprochement</Button>
				<Button href="/inventaire/valeurs/rapprochement" variant="secondary">Annuler</Button>
			</div>
		</Form>
	</Card>
{:else}
	<Card
		title="Le fichier du cabinet"
		description="Son inventaire des immobilisations, au format Excel (.xlsx) ou CSV."
	>
		<Form action="?/read" upload>
			<FileDrop
				label="Fichier du cabinet"
				name="register"
				accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
				required
			/>
			<p class="text-muted text-sm">
				Dans quelle colonne se trouve chaque information ? Indiquez la lettre de la colonne, comme
				dans Excel (A, B, C…). Les lignes qui n’ont pas de référence, de date ou de valeur (titres,
				totaux) sont ignorées.
			</p>
			<div class="grid gap-3 sm:grid-cols-3">
				<Field label="Référence du cabinet" name="reference" value="D" required />
				<Field label="Compte" name="accountCode" value="A" required />
				<Field label="Libellé" name="label" value="B" required />
				<Field label="Date d’acquisition" name="date" value="G" required />
				<Field label="Valeur d’origine" name="amount" value="K" required />
			</div>
			<div class={actions}>
				<Button>Lire le fichier</Button>
				<Button href="/inventaire/valeurs" variant="secondary">Annuler</Button>
			</div>
		</Form>
	</Card>
{/if}
