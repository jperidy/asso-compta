import { decodeText } from '#lib/domain/csv';
import { parseOfx } from '#lib/domain/ofx';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, files } from '#lib/server/forms';
import * as bank from '#lib/server/services/bank';

function read(content: string) {
	try {
		return parseOfx(content);
	} catch (error) {
		throw new BusinessError((error as Error).message);
	}
}

export const actions = {
	default: action(async (data, { cookies }) => {
		const [file] = files(data);
		if (!file) throw new BusinessError('Choisissez le relevé au format OFX.');
		const statements = read(decodeText(new Uint8Array(await file.arrayBuffer())));
		const { created, skipped, warnings } = await bank.importStatements(statements);
		const done = `${created} opération(s) importée(s), ${skipped} déjà connue(s).`;
		if (!warnings.length) redirectWith(cookies, '/banque', done);
		return { done, warnings };
	})
};
