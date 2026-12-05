<script lang="ts">
	import { button, fullControl } from '#lib/components/ui/styles';
	import { today } from '#lib/domain/dates';
	import { units } from '#lib/domain/labels';
	import { formatEuros, parseHundredths, toDecimalString } from '#lib/domain/money';
	import { totals } from '#lib/domain/sales';
	import { restrict } from '#lib/domain/validation';
	import AddressInput from './AddressInput.svelte';
	import Costing, { type CostingData } from './Costing.svelte';
	import ContactFields from './ContactFields.svelte';
	import SalePreview, { type Issuer, type Recipient } from './SalePreview.svelte';
	import Button from './ui/Button.svelte';
	import Card from './ui/Card.svelte';
	import Field from './ui/Field.svelte';

	interface Props {
		kind: 'QUOTE' | 'INVOICE';
		contacts: ({ id: number } & Recipient)[];
		categories: { id: number; label: string }[];
		issuer: Issuer;
		costing?: CostingData | null;
		sale?: {
			contactId: number;
			categoryId: number;
			subject: string;
			issueDate: string;
			dueDate: string;
			activityStart: string;
			activityEnd: string;
			location: string;
			participants: number | null;
			minParticipants: number | null;
			discountBasisPoints: number;
			notes: string;
			lines: {
				designation: string;
				quantityHundredths: number;
				unit: string;
				unitPriceCents: number;
			}[];
		};
	}

	let { kind, contacts, categories, issuer, costing, sale }: Props = $props();

	const blank = () => ({ designation: '', quantity: '', unit: 'participant', unitPrice: '' });
	// The form is seeded once from the record being edited, then owned by the user
	// svelte-ignore state_referenced_locally
	const initial = sale;
	let lines = $state([
		...(initial?.lines.map((line) => ({
			designation: line.designation,
			quantity: toDecimalString(line.quantityHundredths),
			unit: line.unit,
			unitPrice: toDecimalString(line.unitPriceCents)
		})) ?? []),
		...(initial ? [] : [blank(), blank(), blank()])
	]);
	let discount = $state(
		initial?.discountBasisPoints ? toDecimalString(initial.discountBasisPoints) : ''
	);

	const amounts = $derived(
		lines.map((line) => ({
			designation: line.designation,
			unit: line.unit,
			quantityHundredths: parseHundredths(line.quantity) ?? 0,
			unitPriceCents: parseHundredths(line.unitPrice) ?? 0
		}))
	);
	const sum = $derived(totals(amounts, parseHundredths(discount) ?? 0));

	let fields = $state<HTMLElement>();
	let values = $state.raw<Record<string, string>>({});
	let client = $state.raw<Recipient>({ name: '' });

	function read() {
		const controls = [...(fields?.querySelectorAll<HTMLInputElement>('[name]') ?? [])];
		const current = Object.fromEntries(controls.map((control) => [control.name, control.value]));
		const chosen = contacts.find((c) => String(c.id) === current.contactId);
		values = current;
		client = current.newContact
			? { ...current, name: current.newContact }
			: (chosen ?? { name: '' });
	}

	$effect(read);
</script>

<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
	<div class="flex min-w-0 flex-col gap-6" bind:this={fields} oninput={read} onchange={read}>
		<Card title="1. Le client">
			<ContactFields {contacts} noun="Client" value={sale?.contactId} />
		</Card>

		<Card title="2. La prestation">
			<Field label="Objet" name="subject" value={sale?.subject} required />
			<div class="grid gap-4 sm:grid-cols-2">
				<Field
					label="Type de recette"
					name="categoryId"
					options={categories.map((c): [number, string] => [c.id, c.label])}
					value={sale?.categoryId ?? categories.find((c) => c.label.startsWith('Prestations'))?.id}
				/>
				<Field
					label="Date du document"
					name="issueDate"
					type="date"
					value={sale?.issueDate ?? today()}
					required
				/>
				<Field
					label={kind === 'QUOTE' ? 'Valable jusqu’au' : 'À régler avant le'}
					name="dueDate"
					type="date"
					hint="Facultatif : calculé automatiquement"
					value={sale?.dueDate}
				/>
				<AddressInput
					label="Lieu"
					name="location"
					value={sale?.location}
					hint="Texte libre (plan d’eau, locaux…) ou adresse proposée"
				/>
				<Field
					label="Début de l’activité"
					name="activityStart"
					type="date"
					value={sale?.activityStart}
				/>
				<Field
					label="Fin de l’activité"
					name="activityEnd"
					type="date"
					hint="Seulement si elle dure plusieurs jours"
					value={sale?.activityEnd}
				/>
				<Field
					label="Nombre de participants"
					name="participants"
					format="integer"
					value={sale?.participants}
				/>
				<Field
					label="Effectif minimum garanti"
					name="minParticipants"
					format="integer"
					value={sale?.minParticipants}
				/>
			</div>
		</Card>

		<Card title="3. Le détail du prix">
			{#each lines as line, index (line)}
				<fieldset class="border-line grid gap-3 border-b pb-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
					<legend class="sr-only">Ligne {index + 1}</legend>
					<label class="flex flex-col sm:col-span-4">
						<span class="text-sm font-medium">Désignation</span>
						<input class={fullControl} name="designation" bind:value={line.designation} />
					</label>
					<label class="flex flex-col">
						<span>Quantité</span>
						<input
							class={fullControl}
							name="quantity"
							inputmode="decimal"
							{@attach restrict('decimal')}
							bind:value={line.quantity}
						/>
					</label>
					<label class="flex flex-col">
						<span>Unité</span>
						<select class={fullControl} name="unit" bind:value={line.unit}>
							{#each units as unit (unit)}<option>{unit}</option>{/each}
						</select>
					</label>
					<label class="flex flex-col">
						<span>Prix unitaire (€)</span>
						<input
							class={fullControl}
							name="unitPrice"
							inputmode="decimal"
							{@attach restrict('signed')}
							bind:value={line.unitPrice}
						/>
					</label>
					<button
						type="button"
						class="{button} self-end"
						aria-label="Retirer la ligne {index + 1}"
						onclick={() => lines.splice(index, 1)}
					>
						Retirer
					</button>
				</fieldset>
			{/each}
			<div>
				<Button type="button" variant="secondary" onclick={() => lines.push(blank())}>
					Ajouter une ligne
				</Button>
			</div>
			<Field label="Remise (%)" name="discount" format="decimal" bind:value={discount} />
			<p class="text-right text-lg" role="status">
				Sous-total {formatEuros(sum.subtotalCents)} ·
				<strong>Total {formatEuros(sum.totalCents)}</strong>
			</p>
			<Field
				label="Précisions à faire figurer sur le document"
				name="notes"
				multiline
				value={sale?.notes}
			/>
		</Card>
		{#if costing && kind === 'QUOTE'}
			<Card
				title="4. Le montant couvre-t-il les frais ?"
				description="Facultatif, visible des seuls administrateurs. Rien de ceci ne figure sur le devis."
			>
				<Costing
					{costing}
					totals={sum}
					participants={Number(values.participants) || null}
					minParticipants={Number(values.minParticipants) || null}
				/>
			</Card>
		{/if}
	</div>
	<aside
		class="xl:sticky xl:top-6 xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto"
		aria-label="Aperçu du document"
	>
		<h2 class="mb-2">Aperçu</h2>
		<SalePreview
			{kind}
			{issuer}
			{client}
			{values}
			lines={amounts.filter((line) => line.designation || line.unitPriceCents)}
			discountBasisPoints={parseHundredths(discount) ?? 0}
		/>
		<p class="text-muted mt-2 text-xs">La mise en page du PDF peut légèrement différer.</p>
	</aside>
</div>
