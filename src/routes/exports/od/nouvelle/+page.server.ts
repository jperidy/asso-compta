import { isAdmin } from '#lib/domain/permissions';
import { error } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { today } from '#lib/domain/dates';
import { accountNumber, templates, usualAccounts } from '#lib/domain/manual-entries';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import {
	action,
	checkbox,
	date,
	files,
	optionalHundredths,
	parse,
	required,
	text,
	values
} from '#lib/server/forms';
import { db } from '#lib/server/db';
import { attach } from '#lib/server/services/attachments';
import { recordManualEntry } from '#lib/server/services/manual-entries';

const admin = (user?: { access: string } | null) => {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
};

const startRows = 4;
const maximumRows = 40;

export const load = async ({ url, locals }) => {
	admin(locals.user);
	const accounts = await db().account.findMany({
		where: { active: true },
		select: { code: true, label: true },
		orderBy: { code: 'asc' }
	});
	const rank = (code: string) => {
		const index = usualAccounts.indexOf(code);
		return index < 0 ? usualAccounts.length : index;
	};
	return {
		today: today(),
		rows: startRows,
		accounts: accounts.sort((a, b) => rank(a.code) - rank(b.code)),
		template: templates.find((item) => item.id === url.searchParams.get('modele')) ?? null,
		templates
	};
};

const rowShape = { account: text, debit: optionalHundredths, credit: optionalHundredths };

function readRows(data: FormData) {
	const rows = [];
	for (let index = 0; data.has(`account_${index}`) && index < maximumRows; index += 1) {
		const row = new FormData();
		for (const key of Object.keys(rowShape)) {
			row.set(key, String(data.get(`${key}_${index}`) ?? ''));
		}
		try {
			const { account, debit, credit } = parse(rowShape, row);
			const accountCode = accountNumber(account);
			if (account && !accountCode) {
				throw new BusinessError(`Ligne ${index + 1} : indiquez un numéro de compte.`);
			}
			rows.push({ accountCode, debitCents: debit, creditCents: credit });
		} catch (failure) {
			if (failure instanceof ZodError) {
				throw new BusinessError(`Ligne ${index + 1} : ${failure.issues[0]?.message}`);
			}
			throw failure;
		}
	}
	return rows;
}

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		admin(locals.user);
		if (data.get('intent') === 'more') {
			let count = 0;
			while (data.has(`account_${count}`)) count += 1;
			return {
				rows: Math.min(count + 2, maximumRows),
				values: values(data),
				errors: {} as Record<string, string>
			};
		}
		const input = parse({ date, label: required, pieceRef: text, reverse: checkbox }, data);
		const id = await recordManualEntry({ ...input, rows: readRows(data) });
		try {
			for (const file of files(data)) await attach({ journalEntryId: id }, file);
		} catch (failure) {
			if (!(failure instanceof BusinessError)) throw failure;
			redirectWith(
				cookies,
				`/exports/od/${id}/justificatifs?fichier-refuse`,
				'Écriture comptabilisée.'
			);
		}
		redirectWith(cookies, `/exports/od/${id}`, 'Écriture comptabilisée.');
	})
};
