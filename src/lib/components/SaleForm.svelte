<script lang="ts">
	import { addDays, formatDate, isIsoDate, today } from '#lib/domain/dates';
	import { formatEuros, parseHundredths, toDecimalString } from '#lib/domain/money';
	import { documentCategories, totals } from '#lib/domain/sales';
	import AddressInput from './AddressInput.svelte';
	import ContactFields from './ContactFields.svelte';
	import SaleLines, { blankLine } from './SaleLines.svelte';
	import SalePreview, { type Issuer, type Recipient } from './SalePreview.svelte';
	import Card from './ui/Card.svelte';
	import Field from './ui/Field.svelte';

	interface Props {
		kind: 'QUOTE' | 'INVOICE';
		/** A quote is priced in steps of its own: here only who it is for and what it covers */
		scope?: 'full' | 'details';
		contacts: ({ id: number } & Recipient)[];
		categories: { id: number; label: string; accountCode?: string }[];
		issuer: Issuer;
		axis?: { label: string; values: { id: number; name: string }[] } | null;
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
				axisValueId?: number | null;
				designation: string;
				quantityHundredths: number;
				unit: string;
				unitPriceCents: number;
			}[];
		};
	}

	let { kind, scope = 'full', contacts, categories, issuer, axis, sale }: Props = $props();

	// The form is seeded once from the record being edited, then owned by the user
	// svelte-ignore state_referenced_locally
	const initial = sale;
	let lines = $state([
		...(initial?.lines.map((line) => ({
			designation: line.designation,
			quantity: toDecimalString(line.quantityHundredths),
			unit: line.unit,
			unitPrice: toDecimalString(line.unitPriceCents),
			axisValueId: line.axisValueId ? String(line.axisValueId) : ''
		})) ?? []),
		...(initial ? [] : [blankLine(), blankLine(), blankLine()])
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

	const choices = $derived(documentCategories(categories, initial?.categoryId));

	let fields = $state<HTMLElement>();
	let values = $state.raw<Record<string, string>>({});
	let client = $state.raw<Recipient>({ name: '' });

	const calculated = $derived(
		isIsoDate(values.issueDate ?? '')
			? addDays(
					values.issueDate!,
					kind === 'QUOTE' ? issuer.quoteValidityDays : issuer.paymentDelayDays
				)
			: ''
	);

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
					options={choices.map((c): [number, string] => [c.id, c.label])}
					value={sale?.categoryId ?? choices.find((c) => c.label.startsWith('Prestations'))?.id}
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
					hint={calculated
						? `Facultatif. Sans date, ce sera le ${formatDate(calculated)}.`
						: 'Facultatif : calculé d’après la date du document.'}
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
			<Field
				label="Précisions à faire figurer sur le document"
				name="notes"
				placeholder="Ex. repas non compris, matériel fourni"
				multiline
				value={sale?.notes}
			/>
		</Card>

		{#if scope === 'full'}
			<Card title="3. Le détail du prix">
				<SaleLines bind:lines {axis} />
				<Field label="Remise (%)" name="discount" format="decimal" bind:value={discount} />
				<p class="text-right text-lg" role="status">
					Sous-total {formatEuros(sum.subtotalCents)} ·
					<strong>Total {formatEuros(sum.totalCents)}</strong>
				</p>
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
