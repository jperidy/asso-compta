const formatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

export const formatEuros = (cents: number) => formatter.format(cents / 100);

export const toDecimalString = (hundredths: number) =>
	(hundredths / 100).toFixed(2).replace('.', ',');

export function parseHundredths(input: string): number | null {
	const cleaned = input.replace(/[\s€]/g, '').replace(',', '.');
	if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
	return Math.round(Number(cleaned) * 100);
}
