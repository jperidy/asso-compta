import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { classify, undo } from '#lib/server/services/bank';
import {
	addGrant,
	bookingOfTransaction,
	cancelRelease,
	deleteGrant,
	freeBookings,
	fundableAssets,
	getGrant,
	grantWarnings,
	linkBooking,
	postRelease,
	proposeRelease,
	setGrantAssets,
	unlinkBooking,
	updateGrant
} from '#lib/server/services/grants';
import { deleteLine } from '#lib/server/services/inventory';
import { recordManualEntry } from '#lib/server/services/manual-entries';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
const years: Record<string, number> = {};
let city: number;
let transfer: number;

const input = { label: 'Mairie', amountCents: 350000, startDate: '2027-10-01', years: 5 };

const balance = async (code: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode: code },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.debitCents ?? 0) - (_sum.creditCents ?? 0);
};

beforeAll(async () => {
	context = await freshDatabase();
	for (const label of ['2027', '2028']) {
		const year = await db().fiscalYear.upsert({
			where: { label },
			create: { label, startDate: `${label}-01-01`, endDate: `${label}-12-31` },
			update: {}
		});
		years[label] = year.id;
	}
	const account = await db().bankAccount.create({
		data: {
			name: 'Courant',
			accountCode: '512',
			bankId: 'B',
			branchId: 'G',
			number: '1',
			balanceCents: 0,
			balanceDate: '2027-12-31',
			knownSince: '2027-01-01'
		}
	});
	const line = await db().bankTransaction.create({
		data: {
			accountId: account.id,
			fitid: 'SUB1',
			date: '2027-10-01',
			amountCents: 350000,
			label: 'VIR SUBVENTION EQUIPEMENT'
		}
	});
	transfer = line.id;
	await classify(transfer, [{ accountCode: '131', amountCents: 350000 }]);
	city = (await addGrant(input)).id;
});
afterAll(() => context.dispose());

const booking = async () => (await bookingOfTransaction(transfer))!;

describe('payments of a grant', () => {
	it('links the entry of the bank operation, without booking anything', async () => {
		const entries = await db().journalEntry.count();
		const [free] = await freeBookings();
		expect(free).toMatchObject({ amountCents: 350000, date: '2027-10-01' });
		await linkBooking(city, free!.id);
		expect(await db().journalEntry.count()).toBe(entries);
		expect((await booking()).grantReceipt?.grant.label).toBe('Mairie');
		expect((await getGrant(city))!.receipts).toMatchObject([
			{ transactionId: transfer, amountCents: 350000 }
		]);
		expect(await freeBookings()).toEqual([]);
	});

	it('refuses the payment of another grant and an entry which is not one', async () => {
		const other = await addGrant({ ...input, label: 'Autre' });
		await expect(linkBooking(other.id, (await booking()).id)).rejects.toThrow('autre subvention');
		await deleteGrant(other.id);
		const entry = await recordManualEntry({
			date: '2027-03-01',
			label: 'Divers',
			pieceRef: '',
			rows: [
				{ accountCode: '606', debitCents: 100, creditCents: 0 },
				{ accountCode: '741', debitCents: 0, creditCents: 100 }
			],
			reverse: false
		} as never);
		const { id } = (await db().journalEntry.findFirst({
			where: { label: 'Divers' },
			orderBy: { id: 'desc' }
		}))!;
		expect(entry).not.toBeNull();
		await expect(linkBooking(city, id)).rejects.toThrow('compte 131');
	});

	it('forgets a payment whose treatment was undone, and takes the new one', async () => {
		await undo(transfer);
		expect((await getGrant(city))!.receipts).toEqual([]);
		await classify(transfer, [{ accountCode: '131', amountCents: 350000 }]);
		await linkBooking(city, (await booking()).id);
		expect((await getGrant(city))!.receipts).toHaveLength(1);
		await unlinkBooking(city, (await booking()).id);
		expect((await booking()).grantReceipt).toBeNull();
		await linkBooking(city, (await booking()).id);
	});
});

describe('assets paid by a grant', () => {
	let boat: number;
	let sails: number;

	beforeAll(async () => {
		const add = (label: string, amountCents: number) =>
			db().assetLine.create({
				data: { label, date: '2027-07-01', amountCents, years: 5, accountCode: '2188' }
			});
		boat = (await add('Bateaux', 300000)).id;
		sails = (await add('Voiles', 100000)).id;
	});

	it('spreads the grant by value, and keeps the amounts typed', async () => {
		await setGrantAssets(city, [
			{ assetLineId: boat, amountCents: null },
			{ assetLineId: sails, amountCents: null }
		]);
		expect((await getGrant(city))!.assets.map((part) => part.amountCents)).toEqual([262500, 87500]);
		await setGrantAssets(city, [
			{ assetLineId: boat, amountCents: 300000 },
			{ assetLineId: sails, amountCents: null }
		]);
		expect((await getGrant(city))!.assets.map((part) => part.amountCents)).toEqual([300000, 50000]);
	});

	it('never pays more than the asset is worth, all grants together', async () => {
		const region = await addGrant({ ...input, label: 'Région', startDate: '', years: 0 });
		await expect(
			setGrantAssets(region.id, [{ assetLineId: sails, amountCents: 60000 }])
		).rejects.toThrow('ne reste que');
		await expect(
			setGrantAssets(region.id, [{ assetLineId: boat, amountCents: null }])
		).rejects.toThrow('ne reste rien');
		await expect(
			setGrantAssets(region.id, [{ assetLineId: boat, amountCents: 400000 }])
		).rejects.toThrow('dépassent');
		expect((await fundableAssets(region.id)).find((a) => a.id === sails)!.roomCents).toBe(50000);
		expect(grantWarnings((await getGrant(region.id))!).join()).toContain('En attente du matériel');
		await deleteGrant(region.id);
	});

	it('takes the date of the assets and not the one of the payment', async () => {
		const { rows } = await proposeRelease(years['2027']!);
		// 184 days out of 365 from the first of July, one year out of five
		expect(rows[0]!.releaseCents).toBe(35288);
	});

	it('keeps an asset a grant pays, and an amount above what is spread', async () => {
		await expect(deleteLine(boat)).rejects.toThrow('Mairie');
		await expect(updateGrant(city, { ...input, amountCents: 1000 })).rejects.toThrow(
			'déjà rattachés'
		);
	});
});

describe('yearly release', () => {
	it('keeps the share of each grant, posts once, and protects what was booked', async () => {
		const year = years['2027']!;
		await postRelease(year);
		await expect(postRelease(year)).rejects.toThrow('déjà passée');
		expect(await balance('139')).toBe(35288);
		expect(await balance('747')).toBe(-35288);
		expect((await getGrant(city))!.releases).toMatchObject([{ amountCents: 35288 }]);
		await expect(updateGrant(city, { ...input, years: 7 })).rejects.toThrow('annulez-la');
		await expect(setGrantAssets(city, [])).rejects.toThrow('annulez-la');
		await expect(deleteGrant(city)).rejects.toThrow('annulez-la');
		// Words may change: no figure depends on them
		await updateGrant(city, { ...input, label: 'Ville' });
		expect((await proposeRelease(year)).stale).toBe(false);
	});

	it('goes in the order of the years', async () => {
		await postRelease(years['2028']!);
		expect(await balance('139')).toBe(35288 + 70000);
		await expect(cancelRelease(years['2027']!)).rejects.toThrow('2028');
		await cancelRelease(years['2028']!);
		expect(await balance('139')).toBe(35288);
	});

	it('leaves a closed year alone and catches up in the open one', async () => {
		await db().fiscalYear.update({ where: { id: years['2027']! }, data: { closed: true } });
		await expect(cancelRelease(years['2027']!)).rejects.toThrow('clôturé');
		await expect(deleteGrant(city)).rejects.toThrow('ne peut plus');
		await setGrantAssets(city, []);
		await updateGrant(city, { ...input, startDate: '2027-01-01', years: 5 });
		const next = await proposeRelease(years['2028']!);
		expect(next.rows[0]!.releaseCents).toBe(140000 - 35288);
		await db().fiscalYear.update({ where: { id: years['2027']! }, data: { closed: false } });
	});

	it('cancels, then lets the grant go', async () => {
		await cancelRelease(years['2027']!);
		expect((await proposeRelease(years['2027']!)).posted).toBe(false);
		expect(await balance('139')).toBe(0);
		await deleteGrant(city);
		expect(await getGrant(city)).toBeNull();
		expect(await freeBookings()).toHaveLength(1);
	});
});

describe('what the accounts hold', () => {
	it('tells the amount booked to 131 without a grant', async () => {
		expect((await proposeRelease(years['2027']!)).unlistedCents).toBe(350000);
		const grant = await addGrant(input, (await booking()).id);
		expect((await proposeRelease(years['2027']!)).unlistedCents).toBe(0);
		await deleteGrant(grant.id);
	});

	it('counts the previous year while its balance is not carried forward', async () => {
		const grant = await addGrant(input, (await booking()).id);
		expect(await proposeRelease(years['2028']!)).toMatchObject({
			unlistedCents: 0,
			releasedGapCents: 0
		});
		await deleteGrant(grant.id);
		expect((await proposeRelease(years['2028']!)).unlistedCents).toBe(350000);
	});

	it('refuses to go on from a release booked before the detail was kept', async () => {
		const grant = await addGrant(input);
		await postRelease(years['2027']!);
		await db().grantRelease.deleteMany();
		await expect(postRelease(years['2028']!)).rejects.toThrow('sans le détail');
		await updateGrant(grant.id, {
			...input,
			releasedBeforeCents: 17644,
			releasedUntil: '2027-12-31'
		});
		expect((await proposeRelease(years['2028']!)).untraced).toEqual([]);
	});

	it('refuses figures which do not hold', async () => {
		const add = (change: object) => addGrant({ ...input, ...change });
		await expect(add({ amountCents: 0 })).rejects.toThrow('positif');
		await expect(add({ years: 80 })).rejects.toThrow('durée');
		await expect(add({ years: 0 })).rejects.toThrow('ou aucun des deux');
		await expect(add({ releasedBeforeCents: 400000 })).rejects.toThrow('déjà repris');
		await expect(add({ releasedBeforeCents: 100 })).rejects.toThrow('dernier exercice');
	});
});
