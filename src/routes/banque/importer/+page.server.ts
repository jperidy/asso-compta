import { parseBankCsv } from '#lib/domain/bank-csv';
import { decodeText } from '#lib/domain/csv';
import { parseHundredths } from '#lib/domain/money';
import { parseOfx } from '#lib/domain/ofx';
import { db } from '#lib/server/db';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, files, optionalId, parse, text } from '#lib/server/forms';
import * as bank from '#lib/server/services/bank';

export const load = async () => ({
	accounts: await db().bankAccount.findMany({ orderBy: { accountCode: 'asc' } })
});

function read<T>(parser: () => T) {
	try {
		return parser();
	} catch (error) {
		throw new BusinessError((error as Error).message);
	}
}

export const actions = {
	default: action(async (data, { cookies }) => {
		const [file] = files(data);
		if (!file) throw new BusinessError('Choisissez le relevé au format OFX ou CSV.');
		const content = decodeText(new Uint8Array(await file.arrayBuffer()));
		const result = file.name.toLowerCase().endsWith('.csv')
			? await importCsv(content, data)
			: await bank.importStatements(read(() => parseOfx(content)));
		const { created, skipped, cashLinked, cashNotes } = result;
		const warnings = [...result.warnings, ...cashNotes];
		const linked = cashLinked
			? ` ${cashLinked} versement(s) ou retrait(s) d’espèces saisi(s) à la main rapproché(s).`
			: '';
		const done = `${created} opération(s) importée(s), ${skipped} déjà connue(s).${linked}`;
		if (!warnings.length) redirectWith(cookies, '/banque', done);
		return { done, warnings };
	})
};

async function importCsv(content: string, data: FormData) {
	const { accountId, closing } = parse({ accountId: optionalId, closing: text }, data);
	const closingCents = closing ? parseHundredths(closing) : null;
	if (closing && closingCents === null)
		throw new BusinessError('Indiquez le solde, par exemple 1250,40.');
	if (!accountId) throw new BusinessError('Choisissez le compte bancaire de ce fichier CSV.');
	const lines = read(() => parseBankCsv(content));
	return bank.importCsvLines(
		accountId,
		lines,
		closingCents === null ? null : { balanceCents: closingCents }
	);
}
