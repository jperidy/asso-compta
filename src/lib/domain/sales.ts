export interface SaleLine {
	quantityHundredths: number;
	unitPriceCents: number;
}

export const lineTotal = (line: SaleLine) =>
	Math.round((line.quantityHundredths * line.unitPriceCents) / 100);

export function totals(lines: SaleLine[], discountBasisPoints: number) {
	const subtotalCents = lines.reduce((sum, line) => sum + lineTotal(line), 0);
	const discountCents = Math.round((subtotalCents * discountBasisPoints) / 10000);
	return { subtotalCents, discountCents, totalCents: subtotalCents - discountCents };
}

const invariableUnits = ['forfait'];

export function formatQuantity(quantityHundredths: number, unit: string) {
	const value = quantityHundredths / 100;
	const plural = value >= 2 && !invariableUnits.includes(unit);
	const label = plural ? unit.replace(/(demi-journée|journée|[^\s-]+)$/, '$1s') : unit;
	return `${value.toLocaleString('fr-FR')} ${label}`;
}

export const formatNumber = (prefix: 'D' | 'F' | 'A' | '', year: string, sequence: number) =>
	`${prefix}${year}-${String(sequence).padStart(4, '0')}`;
