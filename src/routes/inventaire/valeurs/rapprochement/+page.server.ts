import { z } from 'zod';
import { decodeText, parseCsv } from '#lib/domain/csv';
import { readRegister } from '#lib/domain/register';
import { BusinessError } from '#lib/server/errors';
import { readWorkbook } from '#lib/server/exports/xlsx';
import { redirectWith } from '#lib/server/flash';
import { action, files, parse } from '#lib/server/forms';
import {
	proposeRegister,
	registerState,
	saveRegister,
	type RegisterEntry
} from '#lib/server/services/register';

export const load = async () => ({ state: await registerState() });

const letter = z.string().trim().min(1, 'Indiquez une lettre de colonne.').max(2);

const rowsOf = async (file: File) => {
	const bytes = new Uint8Array(await file.arrayBuffer());
	// A workbook is a zip file; anything else is read as a CSV file
	if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
		try {
			return readWorkbook(bytes);
		} catch (error) {
			throw new BusinessError((error as Error).message);
		}
	}
	return parseCsv(decodeText(bytes));
};

export const actions = {
	read: action(async (data) => {
		const [file] = files(data, 'register');
		if (!file) throw new BusinessError('Choisissez le fichier du cabinet.');
		const columns = parse(
			{
				reference: letter,
				accountCode: letter,
				label: letter,
				date: letter,
				amount: letter
			},
			data
		);
		let register;
		try {
			register = readRegister(await rowsOf(file), columns);
		} catch (error) {
			if (error instanceof BusinessError) throw error;
			throw new BusinessError((error as Error).message);
		}
		if (!register.lines.length) {
			throw new BusinessError(
				'Aucune ligne lue : vérifiez les lettres des colonnes (référence, date et valeur d’origine).'
			);
		}
		return {
			skipped: register.skipped,
			...(await proposeRegister(register.lines))
		};
	}),
	save: action(async (data, { cookies }) => {
		const count = Number(data.get('count'));
		const entries: RegisterEntry[] = [];
		for (let index = 0; index < count; index++) {
			entries.push({
				reference: String(data.get(`reference-${index}`) ?? ''),
				accountCode: String(data.get(`account-${index}`) ?? ''),
				label: String(data.get(`label-${index}`) ?? ''),
				date: String(data.get(`date-${index}`) ?? ''),
				amountCents: Number(data.get(`amount-${index}`)),
				assetLineId: Number(data.get(`match-${index}`)) || null
			});
		}
		if (entries.some((entry) => !entry.reference || !Number.isInteger(entry.amountCents))) {
			throw new BusinessError('Fichier illisible : recommencez la lecture.');
		}
		const saved = await saveRegister(entries);
		redirectWith(
			cookies,
			'/inventaire/valeurs',
			`${saved} ligne(s) du cabinet enregistrée(s) : elles figurent maintenant dans l’export.`
		);
	})
};
