import { describe, expect, it } from 'vitest';
import { agreementState, reminders, settledCents } from '#lib/domain/agreements';

const agreement = {
	signedDate: '2027-01-10',
	startDate: '2027-01-01',
	endDate: '2027-12-31',
	reportDueDate: '',
	amountCents: 300000,
	cancelledAt: null,
	instalments: [
		{ dueDate: '2027-03-01', amountCents: 150000 },
		{ dueDate: '2027-09-01', amountCents: 150000 }
	]
};

describe('agreements', () => {
	it('tells where an agreement stands', () => {
		expect(agreementState({ ...agreement, signedDate: '' }, '2027-02-01')).toBe('draft');
		expect(agreementState(agreement, '2026-12-01')).toBe('upcoming');
		expect(agreementState(agreement, '2027-06-01')).toBe('running');
		expect(agreementState(agreement, '2028-01-01')).toBe('ended');
		expect(agreementState({ ...agreement, startDate: '', endDate: '' }, '2030-01-01')).toBe(
			'running'
		);
		expect(agreementState({ ...agreement, cancelledAt: new Date() }, '2027-06-01')).toBe(
			'cancelled'
		);
	});

	it('adds up what the bank saw, whatever the sign', () => {
		expect(settledCents([{ amountCents: 150000 }, { amountCents: -2000 }])).toBe(152000);
	});

	it('reminds of what is near, the late first', () => {
		const found = reminders(agreement, 0, '2027-03-15');
		expect(found.map((r) => [r.text, r.late])).toEqual([['Versement attendu', true]]);
		// The first payment arrived: the second one is not due yet
		expect(reminders(agreement, 150000, '2027-03-15')).toEqual([]);
		expect(
			reminders({ ...agreement, reportDueDate: '2027-04-01' }, 150000, '2027-03-15').map(
				(r) => r.text
			)
		).toEqual(['Compte rendu à remettre']);
		expect(reminders(agreement, 300000, '2027-12-01').map((r) => r.text)).toEqual([
			'Fin de la convention'
		]);
		expect(reminders({ ...agreement, cancelledAt: new Date() }, 0, '2027-03-15')).toEqual([]);
	});

	it('stops reminding once settled or once the report is handed over', () => {
		const due = { ...agreement, reportDueDate: '2027-04-01' };
		expect(agreementState({ ...agreement, settledDate: '2027-06-01' }, '2027-07-01')).toBe(
			'settled'
		);
		expect(reminders({ ...due, settledDate: '2027-06-01' }, 0, '2027-03-15')).toEqual([]);
		expect(
			reminders({ ...due, reportSentDate: '2027-03-20' }, 150000, '2027-03-25').map((r) => r.text)
		).toEqual([]);
	});
});
