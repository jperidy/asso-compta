export const archiveKinds = {
	BANK: 'Banque',
	EXPENSE: 'Dépense',
	SALE: 'Vente',
	SALE_PAYMENT: 'Encaissement',
	CASH: 'Caisse'
} as const;

export type ArchiveKind = keyof typeof archiveKinds;

export const isArchiveKind = (value: string): value is ArchiveKind =>
	Object.hasOwn(archiveKinds, value);
