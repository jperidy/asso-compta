import { describe, expect, it } from 'vitest';
import {
	countKinds,
	missingDetails,
	acquisitionYears,
	assemblyName,
	countOperations,
	depreciation,
	dueStatus,
	equipmentColumns,
	findInvoices,
	groupOperations,
	operationStatus,
	readEquipmentCsv,
	readValueCsv,
	shareGap,
	shareOf,
	splitByWeights,
	splitCents,
	valueColumns
} from '#lib/domain/inventory';

const line = (date: string, amountCents: number, years: number) => ({ date, amountCents, years });

describe('depreciation', () => {
	it('prorates the first year by days and ends with the remainder', () => {
		const boat = line('2021-05-17', 288_000, 4);
		expect(depreciation(boat, 2021).yearCents).toBe(45_173);
		expect(depreciation(boat, 2024)).toMatchObject({ cumulatedCents: 261_173, netCents: 26_827 });
		expect(depreciation(boat, 2025)).toMatchObject({ yearCents: 26_827, netCents: 0 });
		expect(depreciation(boat, 2030)).toMatchObject({ yearCents: 0, cumulatedCents: 288_000 });
	});

	it('never counts more than one year for a leap year', () => {
		expect(depreciation(line('2024-01-01', 500_000, 5), 2024).yearCents).toBe(100_000);
	});

	it('follows a fiscal year which does not start in January', () => {
		const item = line('2025-09-01', 365_000, 1);
		expect(depreciation(item, 2025, 9).yearCents).toBe(365_000);
		expect(depreciation(line('2025-08-31', 365_000, 1), 2024, 9).yearCents).toBe(1000);
	});

	it('leaves alone what is not depreciated, and ignores what is not bought yet', () => {
		expect(depreciation(line('2020-01-01', 1000, 0), 2025).netCents).toBe(1000);
		expect(depreciation(line('', 1000, 5), 2025)).toMatchObject({ netCents: 1000, held: true });
		expect(depreciation(line('2027-01-01', 1000, 5), 2025)).toMatchObject({
			netCents: 0,
			held: false
		});
	});
});

describe('shares and due dates', () => {
	it('splits a value without losing a cent', () => {
		expect(splitCents(1000, 3)).toEqual([334, 333, 333]);
		expect(shareOf(1000, [9, 2, 5], 2)).toBe(334);
		expect(shareOf(1000, [9, 2, 5], 9)).toBe(333);
		const chosen = new Map([
			[2, 700],
			[5, 200],
			[9, 100]
		]);
		expect([2, 5, 9].map((id) => shareOf(1000, [9, 2, 5], id, chosen))).toEqual([700, 200, 100]);
		// The net value follows the same proportions, and still adds up
		expect([2, 5, 9].map((id) => shareOf(333, [9, 2, 5], id, chosen))).toEqual([234, 66, 33]);
		// One amount missing: back to equal parts
		expect(shareOf(1000, [9, 2], 2, new Map([[2, 900]]))).toBe(500);
		expect(splitByWeights(100, [1, 1, 1])).toEqual([34, 33, 33]);
		expect(splitByWeights(100, [0, 0])).toEqual([50, 50]);
		expect(splitByWeights(-100, [1, 3])).toEqual([-25, -75]);
		expect(shareGap(1000, [700, 200, 100])).toBe(0);
		expect(shareGap(1000, [700, 200])).toBe(-100);
		expect(shareOf(1000, [9], 4)).toBe(0);
	});

	it('flags what is late or due within two months', () => {
		expect(dueStatus('2026-01-01', '2026-02-01')).toBe('late');
		expect(dueStatus('2026-03-01', '2026-02-01')).toBe('soon');
		expect(dueStatus('2026-12-01', '2026-02-01')).toBeNull();
		expect(dueStatus('', '2026-02-01')).toBeNull();
	});
});

describe('inventory files', () => {
	const csv = (columns: readonly string[], ...rows: string[]) =>
		[columns.join(';'), ...rows].join('\n');

	it('reads equipment, with French dates and states', () => {
		const [row] = readEquipmentCsv(
			csv(equipmentColumns, 'EQ-1;Voilier;Voile;;;;hors service;AB12;Hangar;03/05/2024;;')
		);
		expect(row).toMatchObject({
			quantity: 1,
			state: 'OUT_OF_SERVICE',
			acquisitionDate: '2024-05-03',
			dueDate: ''
		});
	});

	it('reads the ensemble a record belongs to, by its name', () => {
		const rows = readEquipmentCsv(
			csv(
				equipmentColumns,
				'A;Coque;Voile;Optimist;Optimist 01;;;;;;;',
				'B;Voile;Voile;Optimist;Optimist 01;;;;;;;',
				'C;Seul;Voile;;;;;;;;;'
			)
		);
		expect(rows.map((row) => row.assembly)).toEqual(['Optimist 01', 'Optimist 01', '']);
	});

	it('reads values covering several items', () => {
		const [row] = readValueCsv(
			csv(valueColumns, 'V1;Deux coques;Voile;2024-05-03;1 200,50;5;2154;EQ-1, EQ-2;;')
		);
		expect(row).toMatchObject({ amountCents: 120_050, years: 5, equipment: ['EQ-1', 'EQ-2'] });
	});

	it('refuses doubles, unknown states and wrong dates', () => {
		const twice = csv(equipmentColumns, 'A;x;;;;;;;;;;', 'A;y;;;;;;;;;;');
		expect(() => readEquipmentCsv(twice)).toThrow('deux fois');
		const alone = csv(equipmentColumns, 'A;x;;Parc;;;;;;;;');
		expect(() => readEquipmentCsv(alone)).toThrow('demande une famille');
		expect(() => readEquipmentCsv(csv(equipmentColumns, 'A;x;;;;;perdu;;;;;'))).toThrow('inconnu');
		expect(() => readValueCsv(csv(valueColumns, 'V;x;;31/02/2024;1;;;;;'))).toThrow('invalide');
		expect(() => readValueCsv(csv(valueColumns, 'V;x;;;;;;;;'))).toThrow('obligatoires');
		const long = csv(equipmentColumns, `A;${'x'.repeat(451)};;;;;;;;;;`);
		expect(() => readEquipmentCsv(long)).toThrow('dépasse');
		expect(() => readEquipmentCsv(csv(equipmentColumns, 'A;x;;;;0;;;;;;'))).toThrow('invalide');
	});
});

describe('invoice search', () => {
	const invoice = (date: string, party: string, amountCents: number) => ({
		date,
		party,
		amountCents,
		label: 'Réparation de la coque',
		reference: ''
	});
	const all = [invoice('2022-04-02', 'Chantier', 125_000), invoice('2024-01-10', 'Voilerie', 900)];

	it('takes words and amounts as typed, over every year', () => {
		for (const query of ['chantier', 'reparation 1 250', '1250.00', '02/04/2022']) {
			expect(findInvoices(all, { query }).map((i) => i.party)).toEqual(['Chantier']);
		}
		expect(findInvoices(all, {}).map((i) => i.party)).toEqual(['Voilerie', 'Chantier']);
		expect(findInvoices(all, { year: 2022 })).toHaveLength(1);
		expect(findInvoices(all, { amountCents: 125_000 })[0]!.party).toBe('Chantier');
	});
});

describe('operations to do', () => {
	const operation = (equipmentId: number, date: string, label: string) => ({
		equipmentId,
		equipment: `Matériel ${equipmentId}`,
		group: '',
		eventId: equipmentId,
		kind: 'CHECK',
		label,
		date
	});

	it('is late, within thirty days, or later', () => {
		expect(operationStatus('2026-05-31', '2026-06-01')).toBe('late');
		expect(operationStatus('2026-06-01', '2026-06-01')).toBe('soon');
		expect(operationStatus('2026-07-01', '2026-06-01')).toBe('soon');
		expect(operationStatus('2026-07-02', '2026-06-01')).toBe('later');
	});

	it('reads the same operation of a day on one line', () => {
		const groups = groupOperations([
			operation(1, '2026-06-02', 'Révision'),
			operation(2, '2026-06-02', 'Révision'),
			operation(3, '2026-06-03', 'Révision')
		]);
		expect(groups.map((group) => group.items.length)).toEqual([2, 1]);
	});

	it('counts apart what is late', () => {
		const operations = [operation(1, '2026-05-01', 'a'), operation(2, '2026-06-10', 'b')];
		expect(countOperations(operations, '2026-06-01')).toEqual({ late: 1, soon: 1 });
	});

	it('gives the years of acquisition of a group', () => {
		expect(acquisitionYears(['', '2024-03-01'])).toBe('2024');
		expect(acquisitionYears(['2025-01-01', '2021-06-01', '2025-09-01'])).toBe('2021 – 2025');
		expect(acquisitionYears([])).toBe('');
	});
});

describe('records to complete', () => {
	it('lists what is missing, nothing for an item that left', () => {
		expect(missingDetails({ serialNumber: '', photoId: null, state: 'IN_SERVICE' })).toEqual([
			'numéro de série',
			'photo'
		]);
		expect(missingDetails({ serialNumber: ' 123 ', photoId: null, state: 'IN_SERVICE' })).toEqual([
			'photo'
		]);
		expect(missingDetails({ serialNumber: '1', photoId: 4, state: 'IN_SERVICE' })).toEqual([]);
		expect(missingDetails({ serialNumber: '', photoId: null, state: 'DISPOSED' })).toEqual([]);
	});
});

describe('counting records by kind', () => {
	it('says nothing until a kind is given, then counts each kind apart', () => {
		expect(countKinds([{ kind: '' }, { kind: ' ' }])).toEqual([]);
		expect(
			countKinds([
				{ kind: 'Voile' },
				{ kind: 'coque' },
				{ kind: 'voile' },
				{ kind: 'Coque' },
				{ kind: 'Remorque' },
				{ kind: '' }
			])
		).toEqual([
			{ kind: 'coque', count: 2 },
			{ kind: 'voile', count: 2 },
			{ kind: 'remorque', count: 1 },
			{ kind: 'sans type', count: 1 }
		]);
	});
});

describe('ensemble names', () => {
	it('joins the names of the records, to be changed afterwards', () => {
		expect(assemblyName(['Coque', ' Voile ', '', 'Chariot'])).toBe('Coque + Voile + Chariot');
		expect(assemblyName([])).toBe('');
	});

	it('cuts a long name', () => {
		const name = assemblyName(['x'.repeat(60), 'y'.repeat(60)]);
		expect(name).toHaveLength(80);
		expect(name.endsWith('…')).toBe(true);
	});
});
