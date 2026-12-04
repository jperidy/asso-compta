import { formatDate } from './dates';

interface Document {
	kind: 'QUOTE' | 'INVOICE' | 'CREDIT_NOTE';
	dueDate: string;
	notes: string;
	activityStart: string;
	activityEnd: string;
	location: string;
	participants: number | null;
	minParticipants: number | null;
}

export interface Mentions {
	vatMention: string;
	quoteConditions: string;
	paymentTerms: string;
	latePaymentTerms: string;
	bankDetails: string;
}

const present = (...parts: (string | false | null | undefined)[]) =>
	parts.filter(Boolean) as string[];

function activityPeriod(start: string, end: string) {
	if (!start) return '';
	if (!end || end === start) return `Date de l’activité : ${formatDate(start)}`;
	return `Activité du ${formatDate(start)} au ${formatDate(end)}`;
}

export const activityDetails = (document: Document) =>
	present(
		activityPeriod(document.activityStart, document.activityEnd),
		document.location && `Lieu : ${document.location}`,
		document.participants ? `Nombre de participants : ${document.participants}` : '',
		document.minParticipants ? `Effectif minimum garanti : ${document.minParticipants}` : ''
	);

export function documentConditions(document: Document, issuer: Mentions, cancels?: string | null) {
	const due = document.dueDate ? formatDate(document.dueDate) : '';
	if (document.kind === 'QUOTE') {
		return present(
			document.notes,
			issuer.quoteConditions,
			due && `Devis valable jusqu’au ${due}.`,
			issuer.vatMention
		);
	}
	const invoice = document.kind === 'INVOICE';
	return present(
		document.notes,
		document.kind === 'CREDIT_NOTE' && cancels ? `Avoir annulant la facture ${cancels}.` : '',
		invoice && due && `Échéance : ${due}.`,
		invoice && issuer.paymentTerms,
		invoice && issuer.latePaymentTerms,
		invoice && issuer.bankDetails,
		issuer.vatMention
	);
}
