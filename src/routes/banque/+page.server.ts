import { addDays, today } from '#lib/domain/dates';
import { decodeText } from '#lib/domain/csv';
import { parseOfx } from '#lib/domain/ofx';
import { BusinessError } from '#lib/server/errors';
import { action, files, id, parse, required } from '#lib/server/forms';
import * as bank from '#lib/server/services/bank';

export const load = async () => ({
	...(await bank.overview()),
	openCount: await bank.countOpen(),
	staleBefore: addDays(today(), -31)
});

function read(content: string) {
	try {
		return parseOfx(content);
	} catch (error) {
		throw new BusinessError((error as Error).message);
	}
}

export const actions = {
	import: action(async (data) => {
		const [file] = files(data);
		if (!file) throw new BusinessError('Choisissez le relevé au format OFX.');
		const statements = read(decodeText(new Uint8Array(await file.arrayBuffer())));
		const { created, skipped, warnings } = await bank.importStatements(statements);
		return {
			done: `${created} opération(s) importée(s), ${skipped} déjà connue(s).`,
			warnings
		};
	}),
	rename: action(async (data) => {
		const { account, name } = parse({ account: id, name: required }, data);
		await bank.renameAccount(account, name);
		return { done: 'Compte renommé.' };
	})
};
