import { z } from 'zod';
import { fiscalYearBounds, today } from '#lib/domain/dates';
import { decodeText } from '#lib/domain/csv';
import { parseOpeningCsv, usualOpeningAccounts, type OpeningRow } from '#lib/domain/opening';
import { BusinessError } from '#lib/server/errors';
import { action, date, files, hundredths, parse, text } from '#lib/server/forms';
import { cancelOpening, openingPosted, postOpening } from '#lib/server/services/opening';
import { getOrganization } from '#lib/server/services/directory';

const freeRows = 3;
const optionalAmount = z
	.string()
	.default('')
	.transform((value) => value || '0')
	.pipe(hundredths);

export const load = async () => {
	const { fiscalYearStartMonth } = await getOrganization();
	return {
		posted: await openingPosted(),
		usual: usualOpeningAccounts,
		freeRows,
		start: fiscalYearBounds(today(), fiscalYearStartMonth).startDate
	};
};

const subset = (data: FormData, names: Record<string, string>) => {
	const result = new FormData();
	for (const [key, from] of Object.entries(names)) result.set(key, String(data.get(from) ?? ''));
	return result;
};

const freeShape = {
	code: text,
	side: z.enum(['debit', 'credit']).default('debit'),
	amount: optionalAmount
};

export const actions = {
	post: action(async (data) => {
		const { openingDate } = parse({ openingDate: date }, data);
		const rows: OpeningRow[] = usualOpeningAccounts.map((account) => ({
			accountCode: account.code,
			side: account.side,
			cents: parse({ amount: optionalAmount }, subset(data, { amount: `amount_${account.code}` }))
				.amount
		}));
		for (let index = 0; index < freeRows; index += 1) {
			const row = parse(
				freeShape,
				subset(data, {
					code: `code_${index}`,
					side: `side_${index}`,
					amount: `amount_free${index}`
				})
			);
			if (row.code) rows.push({ accountCode: row.code, side: row.side, cents: row.amount });
		}
		await postOpening(openingDate, rows);
		return { done: 'Soldes d’ouverture enregistrés.' };
	}),
	import: action(async (data) => {
		const { openingDate } = parse({ openingDate: date }, data);
		const [file] = files(data);
		if (!file) throw new BusinessError('Choisissez le fichier de la balance (CSV).');
		let rows;
		try {
			rows = parseOpeningCsv(decodeText(new Uint8Array(await file.arrayBuffer())));
		} catch (error) {
			throw new BusinessError((error as Error).message);
		}
		await postOpening(openingDate, rows);
		return { done: `Soldes d’ouverture enregistrés (${rows.length} ligne(s)).` };
	}),
	cancel: action(async () => {
		await cancelOpening();
		return { done: 'Soldes d’ouverture annulés.' };
	})
};
