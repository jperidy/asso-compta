import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import * as agreements from '#lib/server/services/agreements';
import { attach } from '#lib/server/services/attachments';
import { listAgreementContacts, saveContact } from '#lib/server/services/directory';
import { integrityReport } from '#lib/server/services/integrity';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let accountId: number;
let contactId: number;

const input = (over: Partial<agreements.AgreementInput> = {}): agreements.AgreementInput => ({
	reference: 'CONV-1',
	title: 'Subvention de fonctionnement',
	kind: 'SUBSIDY',
	incoming: true,
	contactId,
	signedDate: '2027-01-10',
	startDate: '2027-01-01',
	endDate: '2027-12-31',
	reportDueDate: '',
	amountCents: 300000,
	notes: '',
	...over
});

let fitid = 0;
const line = (amountCents: number) =>
	db().bankTransaction.create({
		data: { accountId, fitid: `A${++fitid}`, date: '2027-03-01', amountCents, label: 'VIR MAIRIE' }
	});

beforeAll(async () => {
	context = await freshDatabase();
	accountId = (
		await db().bankAccount.create({
			data: {
				bankId: '1',
				branchId: '1',
				number: '1',
				name: 'Compte',
				accountCode: '512',
				balanceCents: 0,
				balanceDate: '2027-01-01',
				knownSince: '2027-01-01'
			}
		})
	).id;
	contactId = (
		await saveContact({
			name: 'Mairie',
			kind: 'CLIENT',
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
		})
	).id;
});
afterAll(() => context.dispose());

describe('agreements', () => {
	it('checks what is entered', async () => {
		await expect(agreements.createAgreement(input({ title: ' ' }))).rejects.toThrow('titre');
		await expect(
			agreements.createAgreement(input({ startDate: '2027-05-01', endDate: '2027-04-01' }))
		).rejects.toThrow('précéder');
		await expect(agreements.createAgreement(input({ amountCents: -1 }))).rejects.toThrow('négatif');
	});

	it('keeps documents, a payment schedule and the bank lines that explain it', async () => {
		const agreement = await agreements.createAgreement(input());
		await attach(
			{ agreementId: agreement.id },
			new File(['%PDF-1.7 convention'], 'convention.pdf')
		);
		await agreements.addInstalment(agreement.id, {
			dueDate: '2027-03-01',
			amountCents: 150000,
			label: 'Acompte'
		});
		await expect(
			agreements.addInstalment(agreement.id, { dueDate: '2027-09-01', amountCents: 0, label: '' })
		).rejects.toThrow('positif');

		const credit = await line(150000);
		const debit = await line(-5000);
		await expect(agreements.linkTransaction(agreement.id, debit.id)).rejects.toThrow('crédite');
		await agreements.linkTransaction(agreement.id, credit.id);
		const other = await agreements.createAgreement(input({ title: 'Autre' }));
		await expect(agreements.linkTransaction(other.id, credit.id)).rejects.toThrow('déjà rattachée');

		const loaded = await agreements.getAgreement(agreement.id);
		expect(loaded?.attachments).toHaveLength(1);
		expect(loaded?.instalments).toHaveLength(1);
		expect(loaded?.transactions.map((t) => t.id)).toEqual([credit.id]);
		expect((await agreements.freeLines(true)).some((l) => l.id === credit.id)).toBe(false);

		await expect(agreements.deleteAgreement(agreement.id)).rejects.toThrow('résiliez');
		await expect(
			agreements.updateAgreement(agreement.id, input({ incoming: false }))
		).rejects.toThrow('sens');
		await agreements.setCancelled(agreement.id, true);
		await expect(agreements.linkTransaction(agreement.id, (await line(100)).id)).rejects.toThrow(
			'résiliée'
		);
		await agreements.unlinkTransaction(credit.id);
		expect((await agreements.freeLines(true)).some((l) => l.id === credit.id)).toBe(true);
		await agreements.deleteAgreement(other.id);
		expect((await integrityReport()).text).toContain('Aucune anomalie');
	});

	it('flags a finished agreement that is mostly unpaid', async () => {
		const old = await agreements.createAgreement(
			input({ title: 'Ancienne', startDate: '2025-01-01', endDate: '2025-12-31' })
		);
		expect(old.id).toBeGreaterThan(0);
		const found = (await integrityReport()).findings.map((f) => f.code);
		expect(found).toContain('agreement-short');
	});

	it('settles an agreement, keeps the value in kind, and reopens it', async () => {
		const created = await agreements.createAgreement(
			input({ title: 'Prêt de salle', inKindCents: 120000, amountCents: 0 })
		);
		expect((await agreements.getAgreement(created.id))?.inKindCents).toBe(120000);
		await expect(agreements.settleAgreement(created.id, 'demain', '')).rejects.toThrow('date');
		await agreements.settleAgreement(created.id, '2027-06-30', '2027-06-15');
		const settled = await agreements.getAgreement(created.id);
		expect([settled?.settledDate, settled?.reportSentDate]).toEqual(['2027-06-30', '2027-06-15']);
		await agreements.unsettleAgreement(created.id);
		expect((await agreements.getAgreement(created.id))?.settledDate).toBe('');
		await agreements.setCancelled(created.id, true);
		await expect(agreements.settleAgreement(created.id, '2027-06-30', '')).rejects.toThrow(
			'résiliée'
		);
	});

	it('offers first, as organisation, the contacts that already fund', async () => {
		await saveContact({
			name: 'Aaa papeterie',
			kind: 'SUPPLIER',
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
		});
		await agreements.createAgreement(input({ reference: 'CONV-ORG', incoming: true }));
		const offered = await listAgreementContacts();
		expect(offered[0]).toEqual({ id: contactId, name: 'Mairie · financeur' });
		expect(offered.map((contact) => contact.name)).toContain('Aaa papeterie');
		expect(offered.findIndex((contact) => contact.name === 'Aaa papeterie')).toBeGreaterThan(0);
	});
});
