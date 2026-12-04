import { z } from 'zod';
import { incomeStatement } from '#lib/domain/reports';
import { action, id, parse } from '#lib/server/forms';
import { ledgerRows } from '#lib/server/exports/accounting';
import { listFiscalYears, setFiscalYearClosed } from '#lib/server/services/ledger';
import { error } from '@sveltejs/kit';

export const load = async ({ url }) => {
	const years = await listFiscalYears();
	const year = years.find((y) => String(y.id) === url.searchParams.get('exercice')) ?? years[0];
	const rows = year ? await ledgerRows(year.id) : [];
	return { years, year, statement: incomeStatement(rows), entries: rows.slice(-100).reverse() };
};

export const actions = {
	close: action(async (data, { locals }) => {
		if (locals.user?.role !== 'ADMIN') error(403, 'Réservé aux administrateurs.');
		const { year, closed } = parse({ year: id, closed: z.enum(['yes', 'no']) }, data);
		await setFiscalYearClosed(year, closed === 'yes');
		return { done: 'Exercice mis à jour.' };
	})
};
