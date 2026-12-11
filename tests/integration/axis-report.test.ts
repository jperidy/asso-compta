import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addAxisValue, axisReport, setAxisLabel } from '#lib/server/services/axis';
import { db } from '#lib/server/db';
import { saveContact } from '#lib/server/services/directory';
import * as purchases from '#lib/server/services/purchases';
import * as sales from '#lib/server/services/sales';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let sailing: number;
let courses: number;

const contact = (name: string, kind: 'SUPPLIER' | 'CLIENT') =>
	saveContact({
		name,
		kind,
		attention: '',
		address: '',
		zipCode: '',
		city: '',
		email: '',
		phone: '',
		siret: '',
		iban: '',
		notes: '',
		defaultCategoryId: null
	}).then((c) => c.id);

beforeAll(async () => {
	context = await freshDatabase();
	await setAxisLabel('Activité');
	await addAxisValue('Voile');
	await addAxisValue('Stages');
	[sailing, courses] = (await db().axisValue.findMany({ orderBy: { id: 'asc' } })).map(
		(v) => v.id
	) as [number, number];
	const supplier = await contact('Station', 'SUPPLIER');
	const client = await contact('Ecole', 'CLIENT');
	const fuel = (await category('Carburant')).id;
	const income = (await category('Prestations de services')).id;
	await purchases.createPurchase({
		contactId: supplier,
		claimantName: '',
		label: 'Essence',
		supplierRef: '',
		invoiceDate: '2026-03-01',
		dueDate: null,
		amountCents: 3000,
		categoryId: fuel,
		axisValueId: sailing,
		needsReview: false
	});
	await purchases.createPurchase({
		contactId: supplier,
		claimantName: '',
		label: 'Divers',
		supplierRef: '',
		invoiceDate: '2026-03-02',
		dueDate: null,
		amountCents: 1000,
		categoryId: fuel,
		needsReview: false
	});
	const draft = await sales.createDraft('INVOICE', {
		contactId: client,
		categoryId: income,
		subject: 'Stage',
		issueDate: '2026-04-01',
		dueDate: null,
		activityStart: '',
		activityEnd: '',
		location: '',
		participants: null,
		minParticipants: null,
		discountBasisPoints: 0,
		notes: '',
		axisValueId: courses,
		lines: [
			{ designation: 'Stage', quantityHundredths: 200, unit: 'participant', unitPriceCents: 5000 }
		]
	});
	await sales.issue(draft.id);
});
afterAll(() => context.dispose());

describe('result by axis', () => {
	it('groups expenses and revenue by value, and the rest apart', async () => {
		const rows = await axisReport('2026-01-01', '2026-12-31');
		expect(rows).toEqual([
			{ name: 'Sans axe', expenseCents: 1000, revenueCents: 0, resultCents: -1000 },
			{ name: 'Stages', expenseCents: 0, revenueCents: 10000, resultCents: 10000 },
			{ name: 'Voile', expenseCents: 3000, revenueCents: 0, resultCents: -3000 }
		]);
	});

	it('leaves out what is outside the period', async () => {
		expect(await axisReport('2027-01-01', '2027-12-31')).toEqual([]);
	});
});

describe('axis on each sale line', () => {
	it('keeps one value per line and lets a line without one follow the document', async () => {
		const client = await contact('Club', 'CLIENT');
		const income = (await category('Prestations de services')).id;
		const draft = await sales.createDraft('QUOTE', {
			contactId: client,
			categoryId: income,
			subject: 'Semaine',
			issueDate: '2026-05-01',
			dueDate: null,
			activityStart: '',
			activityEnd: '',
			location: '',
			participants: null,
			minParticipants: null,
			discountBasisPoints: 0,
			notes: '',
			axisValueId: courses,
			lines: [
				{
					designation: 'Voile',
					quantityHundredths: 100,
					unit: 'forfait',
					unitPriceCents: 1000,
					axisValueId: sailing
				},
				{ designation: 'Repas', quantityHundredths: 100, unit: 'forfait', unitPriceCents: 500 }
			]
		});
		const lines = await db().salesLine.findMany({
			where: { documentId: draft.id },
			orderBy: { position: 'asc' }
		});
		expect(lines.map((line) => line.axisValueId)).toEqual([sailing, courses]);
		await sales.setDraftLines(draft.id, [
			{
				designation: 'Voile',
				quantityHundredths: 100,
				unit: 'forfait',
				unitPriceCents: 1000,
				axisValueId: courses
			}
		]);
		const kept = await db().salesLine.findMany({ where: { documentId: draft.id } });
		expect(kept.map((line) => line.axisValueId)).toEqual([courses]);
	});
});
