import { decodeText, toCsv } from '#lib/domain/csv';
import {
	equipmentColumns,
	readEquipmentCsv,
	readValueCsv,
	valueColumns
} from '#lib/domain/inventory';
import { BusinessError } from '#lib/server/errors';
import { action, files } from '#lib/server/forms';
import { importInventory } from '#lib/server/services/inventory';

export const load = () => ({
	templates: {
		equipment: toCsv(
			[...equipmentColumns],
			[
				[
					'EQ-001',
					'Voilier école',
					'Dériveurs',
					'Flotte école',
					'Voilier école complet',
					1,
					'En service',
					'',
					'',
					'',
					'',
					''
				],
				[
					'EQ-002',
					'Grand-voile',
					'Dériveurs',
					'Flotte école',
					'Voilier école complet',
					1,
					'En service',
					'',
					'',
					'',
					'',
					''
				]
			]
		),
		values: toCsv(
			[...valueColumns],
			[['V-001', 'Achat de la coque', '', '03/05/2024', '4500,00', 5, '2154', 'EQ-001', '', '']]
		)
	}
});

async function read<Result>(data: FormData, name: string, parser: (content: string) => Result[]) {
	const [file] = files(data, name);
	if (!file) return [];
	try {
		return parser(decodeText(new Uint8Array(await file.arrayBuffer())));
	} catch (error) {
		throw new BusinessError((error as Error).message);
	}
}

export const actions = {
	default: action(async (data) => {
		const equipment = await read(data, 'equipment', readEquipmentCsv);
		const values = await read(data, 'values', readValueCsv);
		if (!equipment.length && !values.length) {
			throw new BusinessError('Choisissez au moins un fichier contenant des lignes.');
		}
		const result = await importInventory(equipment, values);
		return {
			done: `Import terminé : ${result.equipment} fiche(s), ${result.values} valeur(s), ${result.skipped} référence(s) déjà connue(s).`
		};
	})
};
