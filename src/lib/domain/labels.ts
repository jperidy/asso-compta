export const paymentMethods = {
	TRANSFER: 'Virement',
	CARD: 'Carte bancaire',
	DIRECT_DEBIT: 'Prélèvement',
	CHEQUE: 'Chèque',
	CASH: 'Espèces'
} as const;

export const counterMethods = {
	CASH: 'Espèces',
	CARD: 'Carte bancaire',
	CHEQUE: 'Chèque',
	HOLIDAY_VOUCHER: 'Chèque vacances',
	TRANSFER: 'Virement',
	OTHER: 'Autre'
} as const;

export const invoiceMethods = {
	...paymentMethods,
	WAIVER: 'Abandon de frais',
	HOLIDAY_VOUCHER: 'Chèque vacances',
	OTHER: 'Autre'
} as const;

export const receiptMethods = {
	...paymentMethods,
	HOLIDAY_VOUCHER: 'Chèque vacances',
	OTHER: 'Autre',
	CUSTOMER_CREDIT: 'Compte client'
} as const;

export const contactKinds = {
	SUPPLIER: 'Fournisseur',
	CLIENT: 'Client',
	BOTH: 'Client et fournisseur'
} as const;

export const salesKinds = { QUOTE: 'Devis', INVOICE: 'Facture', CREDIT_NOTE: 'Avoir' } as const;
/** Orders are never written here: they only come from an outside tool */
export const documentKinds = { ...salesKinds, ORDER: 'Commande' } as const;

export const salesStatuses = {
	DRAFT: 'Brouillon',
	ISSUED: 'Émis',
	ACCEPTED: 'Accepté',
	REFUSED: 'Refusé',
	INVOICED: 'Facturé',
	PAID: 'Réglé',
	CANCELLED: 'Annulé'
} as const;

export const roles = {
	ADMIN: 'Administrateur',
	EDITOR: 'Saisie',
	VIEWER: 'Lecture',
	ACCOUNTANT: 'Cabinet comptable',
	STAFF: 'Salarié (temps de travail seulement)'
} as const;

export const units = [
	'participant',
	'séance',
	'heure',
	'demi-journée',
	'journée',
	'forfait',
	'personne',
	'unité',
	'pièce'
];
