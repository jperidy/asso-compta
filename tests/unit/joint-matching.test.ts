import { describe, expect, it } from 'vitest';
import { solveJointly, type JointOption } from '#lib/domain/joint-matching';

const only = (creditId: number, ...payments: number[]): JointOption => ({
	creditIds: [creditId],
	needs: payments.map((id) => ({ pool: [id], count: 1 }))
});

describe('reading every proposal together', () => {
	it('keeps the single combination that explains every remittance', () => {
		const { kept, assigned, notes } = solveJointly([only(10, 1), only(10, 2), only(11, 1)]);
		expect(kept).toEqual([false, true, true]);
		expect(assigned.get(1)).toEqual([2]);
		expect(assigned.get(2)).toEqual([1]);
		expect(notes.get(10)).toEqual({ together: [10, 11], rivals: [] });
		expect(notes.get(11)).toEqual({ together: [10, 11], rivals: [] });
	});

	it('gives interchangeable payments one to each remittance', () => {
		const any = (creditId: number): JointOption => ({
			creditIds: [creditId],
			needs: [{ pool: [1, 2], count: 1 }]
		});
		const { kept, assigned, notes } = solveJointly([any(10), any(11)]);
		expect(kept).toEqual([true, true]);
		expect([assigned.get(0), assigned.get(1)]).toEqual([[1], [2]]);
		expect(notes.size).toBe(0);
	});

	it('tells remittances apart as rivals when they need the same payment', () => {
		const { kept, notes } = solveJointly([only(10, 1), only(11, 1)]);
		expect(kept).toEqual([true, true]);
		expect(notes.get(10)).toEqual({ together: [], rivals: [11] });
		expect(notes.get(11)).toEqual({ together: [], rivals: [10] });
	});

	it('drops the option of a third remittance that only a rival payment would explain', () => {
		const { kept, notes } = solveJointly([only(10, 1), only(11, 1), only(12, 3), only(12, 1)]);
		expect(kept).toEqual([true, true, true, false]);
		expect(notes.get(12)).toBeUndefined();
		expect(notes.get(10)?.rivals).toEqual([11]);
	});

	it('weighs a group of two remittances against each explained alone', () => {
		const group: JointOption = { creditIds: [10, 11], needs: [{ pool: [1], count: 1 }] };
		const { kept } = solveJointly([group, only(10, 2), only(11, 1)]);
		expect(kept).toEqual([true, true, true]);
		const both = solveJointly([group, only(10, 2)]);
		expect(both.kept).toEqual([true, false]);
	});

	it('leaves remittances that share no payment alone', () => {
		const { kept, notes, assigned } = solveJointly([only(10, 1), only(10, 2), only(11, 3)]);
		expect(kept).toEqual([true, true, true]);
		expect(notes.size).toBe(0);
		expect(assigned.size).toBe(0);
	});
});
