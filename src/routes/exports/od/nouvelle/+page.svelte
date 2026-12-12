<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actions } from '#lib/components/ui/styles';
	import { toDecimalString, parseHundredths } from '#lib/domain/money';
	import { accountNumber } from '#lib/domain/manual-entries';

	let { data } = $props();
	const template = $derived(data.template);
	const count = $derived(Number(page.form?.rows ?? data.rows));
	const labels = $derived(new Map(data.accounts.map((a) => [a.code, a.label])));
	const typed = $state<{ account: string; debit: string; credit: string }[]>([]);

	const value = (index: number, key: 'account' | 'debit' | 'credit') =>
		typed[index]?.[key] ??
		page.form?.values?.[`${key}_${index}`] ??
		(key === 'account' ? prefill(index) : '');
	const prefill = (index: number) =>
		index === 0 ? (template?.debit ?? '') : index === 1 ? (template?.credit ?? '') : '';
	const set = (index: number, key: 'account' | 'debit' | 'credit', next: unknown) => {
		typed[index] ??= {
			account: value(index, 'account'),
			debit: value(index, 'debit'),
			credit: value(index, 'credit')
		};
		typed[index][key] = String(next);
	};
	const total = (key: 'debit' | 'credit') =>
		Array.from({ length: count }, (_, i) => parseHundredths(value(i, key) || '0') ?? 0).reduce(
			(sum, cents) => sum + cents,
			0
		);
</script>

<PageHeader title="Saisir une écriture" back={['/exports/od', 'Opérations diverses']} />

<Card title="Partir d’un cas courant">
	<ul class="flex flex-wrap gap-2">
		{#each data.templates as item (item.id)}
			<li>
				<Button
					href="/exports/od/nouvelle?modele={item.id}"
					variant={template?.id === item.id ? 'primary' : 'secondary'}
				>
					{item.label}
				</Button>
			</li>
		{/each}
	</ul>
	{#if template}<p>{template.explanation}</p>{/if}
</Card>

{#key template?.id}
	<Card title="L’écriture">
		<Form upload>
			<!-- Pressing Enter must post, not add a line: the first submit button is the default one -->
			<button type="submit" class="sr-only" tabindex="-1" aria-hidden="true">Comptabiliser</button>
			<div class="grid gap-3 sm:grid-cols-3">
				<Field label="Date" name="date" type="date" value={data.today} required />
				<Field label="Libellé" name="label" value={template?.title ?? ''} required />
				<Field
					label="Référence de la pièce"
					name="pieceRef"
					hint="Facultative : un numéro est donné sinon"
				/>
			</div>
			<datalist id="accounts">
				{#each data.accounts as account (account.code)}
					<option value={account.code}>{account.code} {account.label}</option>
				{/each}
			</datalist>
			{#each { length: count }, index (index)}
				<fieldset class="bg-surface rounded-lg p-4">
					<legend class="px-1 font-semibold">Ligne {index + 1}</legend>
					<div class="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
						<Field
							label="Compte"
							name="account_{index}"
							list="accounts"
							autocomplete="off"
							hint={labels.get(accountNumber(value(index, 'account'))) ??
								'Tapez un numéro ou un mot'}
							value={value(index, 'account')}
							oninput={(event) => set(index, 'account', event.currentTarget.value)}
						/>
						<Field
							label="Débit (€)"
							name="debit_{index}"
							format="decimal"
							value={value(index, 'debit')}
							oninput={(event) => set(index, 'debit', event.currentTarget.value)}
						/>
						<Field
							label="Crédit (€)"
							name="credit_{index}"
							format="decimal"
							value={value(index, 'credit')}
							oninput={(event) => set(index, 'credit', event.currentTarget.value)}
						/>
					</div>
				</fieldset>
			{/each}
			<p aria-live="polite">
				Total débit : {toDecimalString(total('debit'))} € · Total crédit : {toDecimalString(
					total('credit')
				)} €
			</p>
			<div>
				<Button variant="secondary" name="intent" value="more" formnovalidate>
					Ajouter des lignes
				</Button>
			</div>
			<label class="flex items-start gap-2">
				<input
					type="checkbox"
					name="reverse"
					class="mt-1 size-4"
					checked={page.form?.values
						? page.form.values.reverse === 'on'
						: (template?.reverse ?? false)}
				/>
				<span>
					Extourner : passer l’écriture inverse au premier jour de l’exercice suivant
					<span class="text-muted block text-sm">
						Pour les régularisations de fin d’année, pas pour une correction.
					</span>
				</span>
			</label>
			<FileDrop
				label="Justificatif (facultatif)"
				name="files"
				accept="application/pdf,image/jpeg,image/png,image/webp"
				hint="PDF ou photo, 10 Mo au plus"
				multiple
			/>
			<div class={actions}>
				<Button>Comptabiliser</Button>
				<Button href="/exports/od" variant="secondary">Annuler</Button>
			</div>
		</Form>
	</Card>
{/key}
