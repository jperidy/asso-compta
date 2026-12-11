export const receiptNatures = {
	CASH_GIFT: 'Numéraire',
	WAIVED_EXPENSES:
		'Frais engagés par les bénévoles, dont ils renoncent expressément au remboursement',
	OTHER: 'Autres (don en nature, évalué en euros)'
} as const;

export const receiptModes = {
	CASH: 'Remise d’espèces',
	CHEQUE: 'Chèque',
	TRANSFER: 'Virement, prélèvement, carte bancaire'
} as const;

export type ReceiptNature = keyof typeof receiptNatures;
export type ReceiptMode = keyof typeof receiptModes;

/** SIREN is the first nine digits of the SIRET */
export const sirenOf = (siret: string) => siret.replace(/\s/g, '').slice(0, 9);

export const receiptNumber = (year: string, sequence: number) =>
	`RF-${year}-${String(sequence).padStart(4, '0')}`;
