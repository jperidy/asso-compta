import { parseHundredths } from '#lib/domain/money';
import { BusinessError } from './errors';

/** The amounts typed for each item (`part-<id>` fields), in euros, as cents by identifier */
export function readParts(data: FormData) {
	const amounts = new Map<number, number>();
	for (const [name, value] of data.entries()) {
		if (!name.startsWith('part-')) continue;
		const cents = parseHundredths(String(value) || '0');
		if (cents === null)
			throw new BusinessError('Indiquez des montants en euros, par exemple 12,50.');
		amounts.set(Number(name.slice(5)), cents);
	}
	return amounts;
}
