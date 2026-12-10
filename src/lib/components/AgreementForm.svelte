<script lang="ts">
	import { agreementKinds } from '#lib/domain/agreements';
	import { toDecimalString } from '#lib/domain/money';
	import Field from './ui/Field.svelte';

	interface Props {
		contacts: { id: number; name: string }[];
		funders?: { id: number; name: string }[];
		agreement?: {
			reference: string;
			title: string;
			kind: keyof typeof agreementKinds;
			incoming: boolean;
			contactId: number | null;
			funderId?: number | null;
			signedDate: string;
			startDate: string;
			endDate: string;
			reportDueDate: string;
			amountCents: number;
			inKindCents?: number;
			notes: string;
		};
	}

	let { contacts, funders = [], agreement }: Props = $props();
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<Field
		label="Titre de la convention"
		name="title"
		placeholder="Ex. Subvention de fonctionnement 2027"
		value={agreement?.title}
		required
	/>
	<Field
		label="Numéro ou référence"
		name="reference"
		hint="Celui du financeur ou du partenaire, s’il y en a un"
		value={agreement?.reference}
	/>
	<Field
		label="Type de convention"
		name="kind"
		options={Object.entries(agreementKinds)}
		value={agreement?.kind ?? 'SUBSIDY'}
	/>
	<Field
		label="Organisme"
		name="contactId"
		options={[
			['', 'Aucun pour le moment'],
			...contacts.map((c): [number, string] => [c.id, c.name])
		]}
		value={agreement?.contactId ?? ''}
		hint="Le financeur ou le partenaire, parmi vos contacts"
	/>
	{#if funders.length}
		<Field
			label="Financeur du budget"
			name="funderId"
			options={[['', 'Aucun'], ...funders.map((f): [number, string] => [f.id, f.name])]}
			value={agreement?.funderId ?? ''}
			hint="Pour retrouver automatiquement ses virements parmi les opérations bancaires"
		/>
	{/if}
	<Field
		label="Sens de l’argent"
		name="direction"
		options={[
			['in', 'L’association reçoit de l’argent'],
			['out', 'L’association verse de l’argent']
		]}
		value={agreement && !agreement.incoming ? 'out' : 'in'}
	/>
	<Field
		label="Montant prévu (€)"
		name="amount"
		format="decimal"
		hint="Laisser vide si la convention ne prévoit aucun montant"
		value={agreement?.amountCents ? toDecimalString(agreement.amountCents) : ''}
	/>
	<Field
		label="Valeur des contributions en nature (€)"
		name="inKind"
		format="decimal"
		hint="Locaux, matériel ou temps mis à disposition sans argent : estimation facultative"
		value={agreement?.inKindCents ? toDecimalString(agreement.inKindCents) : ''}
	/>
	<Field
		label="Date de signature"
		name="signedDate"
		type="date"
		hint="Vide tant que la convention n’est pas signée"
		value={agreement?.signedDate}
	/>
	<Field label="Début d’application" name="startDate" type="date" value={agreement?.startDate} />
	<Field label="Fin d’application" name="endDate" type="date" value={agreement?.endDate} />
	<Field
		label="Compte rendu à remettre avant le"
		name="reportDueDate"
		type="date"
		hint="Si le financeur demande un bilan de l’utilisation de l’argent"
		value={agreement?.reportDueDate}
	/>
</div>
<Field
	label="Notes"
	name="notes"
	multiline
	placeholder="Conditions, interlocuteur, engagements, points à surveiller"
	value={agreement?.notes}
/>
