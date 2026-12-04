import { z } from 'zod';
import { decodeText } from '#lib/domain/csv';
import { today } from '#lib/domain/dates';
import { parseExpenseExport } from '#lib/domain/expense-import';
import { readStarter } from '#lib/domain/starter';
import { importStarter } from '#lib/server/services/starter';
import { BusinessError } from '#lib/server/errors';
import { action, files, id, parse, text } from '#lib/server/forms';
import { listCategories } from '#lib/server/services/directory';
import { importExpenses } from '#lib/server/services/expense-import';

export const load = async () => ({ categories: await listCategories('EXPENSE') });

const read = async (data: FormData, name: string) => {
	const [file] = files(data, name);
	return file && decodeText(new Uint8Array(await file.arrayBuffer()));
};

function analyse(content: string, reconciliation?: string) {
	try {
		return parseExpenseExport(content, today(), reconciliation);
	} catch (error) {
		throw new BusinessError((error as Error).message);
	}
}

export const actions = {
	starter: action(async (data) => {
		const chosen = files(data, 'starter');
		if (!chosen.length) throw new BusinessError('Choisissez au moins un fichier.');
		const contents = await Promise.all(
			chosen.map(async (file) => {
				try {
					return readStarter(decodeText(new Uint8Array(await file.arrayBuffer())));
				} catch (error) {
					throw new BusinessError(`${file.name} : ${(error as Error).message}`);
				}
			})
		);
		return { done: 'Reprise terminée.', results: await importStarter(contents) };
	}),
	analyse: action(async (data) => {
		const content = await read(data, 'files');
		if (!content) throw new BusinessError('Choisissez le fichier à reprendre.');
		const reconciliation = (await read(data, 'bank')) ?? '';
		const { expenses, rejected } = analyse(content, reconciliation);
		if (!expenses.length) throw new BusinessError('Le fichier ne contient aucune dépense.');
		const groups = [...new Set(expenses.map((e) => e.group))].sort().map((name) => ({
			name,
			count: expenses.filter((e) => e.group === name).length
		}));
		return {
			preview: {
				content,
				reconciliation,
				groups,
				rejected,
				suppliers: [...new Set(expenses.map((e) => e.supplier).filter(Boolean))].sort(),
				count: expenses.length,
				totalCents: expenses.reduce((sum, e) => sum + e.amountCents, 0),
				unpaid: expenses.filter((e) => !e.paymentDate).length
			}
		};
	}),
	confirm: action(async (data) => {
		const { content, reconciliation } = parse(
			{ content: z.string().min(1).max(1_000_000), reconciliation: z.string().max(1_000_000) },
			data
		);
		const { expenses } = analyse(content, reconciliation);
		const categories: Record<string, number> = {};
		for (const [index, name] of data.getAll('group').entries()) {
			categories[String(name)] = id.parse(data.get(`category-${index}`));
		}
		if (expenses.some((e) => !categories[e.group])) {
			throw new BusinessError('Choisissez une catégorie pour chaque ligne.');
		}
		const reimbursed = data.getAll('reimbursed').map((value) => text.parse(value));
		const { created, skipped } = await importExpenses(expenses, { categories, reimbursed });
		return { done: `${created} dépenses reprises, ${skipped} déjà présentes.` };
	})
};
