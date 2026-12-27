import { levelOnApp } from '#lib/domain/permissions';
import { accessOfAccount } from '../auth';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';

export interface Reader {
	id: number;
	name: string;
	access: string;
}

export interface Member {
	id: number;
	name: string;
	/** Where the weekly summary goes: the address of the account when there is one */
	email: string;
	/** Has an account able to follow actions; for the others someone else notes the progress */
	hasAccount: boolean;
	director: boolean;
	userId: number | null;
	employeeId: number | null;
	personId: number | null;
	hidden: boolean;
	summary: boolean;
	/** Offered when an action is given to someone */
	available: boolean;
}

export interface Viewer {
	memberId: number | null;
	name: string;
	/** Gives actions to others and changes everything */
	director: boolean;
	/** Moves their own actions forward */
	contributes: boolean;
}

const levelOf = (access: string) => levelOnApp(access, 'actions');

/** Everything written about someone follows them when two records turn out to be the same person */
async function absorb(tx: Tx, keepId: number, dropId: number) {
	await tx.teamAction.updateMany({
		where: { responsibleId: dropId },
		data: { responsibleId: keepId }
	});
	await tx.teamAction.updateMany({ where: { proposedId: dropId }, data: { proposedId: keepId } });
	await tx.teamEvent.updateMany({
		where: { responsibleId: dropId },
		data: { responsibleId: keepId }
	});
	await tx.reservedTime.updateMany({ where: { memberId: dropId }, data: { memberId: keepId } });
	const already = await tx.teamActionWatcher.findMany({ where: { memberId: keepId } });
	await tx.teamActionWatcher.deleteMany({
		where: { memberId: dropId, actionId: { in: already.map((row) => row.actionId) } }
	});
	await tx.teamActionWatcher.updateMany({
		where: { memberId: dropId },
		data: { memberId: keepId }
	});
	await tx.teamMember.delete({ where: { id: dropId } });
}

/**
 * Accounts that follow actions and employees are part of the team without anyone typing them again:
 * what is missing is added, and an employee who receives an account stays one person.
 */
async function refreshMembers() {
	const [members, employees, users] = await Promise.all([
		db().teamMember.findMany(),
		db().employee.findMany(),
		db().user.findMany()
	]);
	const levels = new Map(
		await Promise.all(
			users.map(async (user) => [user.id, levelOf(await accessOfAccount(user))] as const)
		)
	);
	const contributes = (userId: number) => ['limited', 'write'].includes(levels.get(userId)!);
	const byEmployee = new Map(members.map((m) => [m.employeeId, m]));
	const byUser = new Map(members.map((m) => [m.userId, m]));
	const work: ((tx: Tx) => Promise<unknown>)[] = [];

	for (const employee of employees) {
		const own = byEmployee.get(employee.id);
		const account = employee.userId ? byUser.get(employee.userId) : undefined;
		const { id: employeeId, name, userId } = employee;
		if (own) {
			const other = account && account.id !== own.id ? account : undefined;
			if (other) work.push((tx) => absorb(tx, own.id, other.id));
			if (own.name !== name || (userId && own.userId !== userId)) {
				const data = { name, ...(userId && { userId }) };
				work.push((tx) => tx.teamMember.update({ where: { id: own.id }, data }));
			}
		} else if (account) {
			const data = { name, employeeId };
			work.push((tx) => tx.teamMember.update({ where: { id: account.id }, data }));
		} else if (employee.active) {
			const data = { name, employeeId, userId };
			work.push((tx) => tx.teamMember.create({ data }));
		}
	}
	const employed = new Set(employees.map((employee) => employee.userId));
	for (const user of users) {
		if (employed.has(user.id)) continue;
		const own = byUser.get(user.id);
		if (own) {
			if (own.name !== user.name && !own.employeeId) {
				const data = { name: user.name };
				work.push((tx) => tx.teamMember.update({ where: { id: own.id }, data }));
			}
		} else if (user.active && contributes(user.id)) {
			const data = { name: user.name, userId: user.id };
			work.push((tx) => tx.teamMember.create({ data }));
		}
	}
	if (work.length) {
		try {
			await db().$transaction(async (tx) => {
				for (const change of work) await change(tx);
			});
		} catch (error) {
			// Another page added the same people at the same moment: they are there
			if (!['P2002', 'P2025', 'P2034'].includes((error as { code?: string }).code ?? '')) {
				throw error;
			}
		}
	}
	return levels;
}

export async function listMembers(): Promise<Member[]> {
	const levels = await refreshMembers();
	const rows = await db().teamMember.findMany({ include: { user: true, employee: true } });
	return rows
		.map((row) => {
			const level = row.user?.active ? levels.get(row.user.id) : undefined;
			const hasAccount = level === 'limited' || level === 'write';
			const linked = row.userId !== null || row.employeeId !== null;
			return {
				id: row.id,
				name: row.name,
				email: hasAccount ? row.user!.email : row.email,
				hasAccount,
				director: level === 'write',
				userId: row.userId,
				employeeId: row.employeeId,
				personId: row.personId,
				hidden: row.hidden,
				summary: row.summary,
				available: !row.hidden && (!linked || hasAccount || (row.employee?.active ?? false))
			};
		})
		.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export function viewerAmong(members: Member[], user: Reader): Viewer {
	const level = levelOf(user.access);
	const own = members.find((member) => member.userId === user.id);
	return {
		memberId: own?.id ?? null,
		name: user.name,
		director: level === 'write',
		contributes: level === 'write' || level === 'limited'
	};
}

export interface MemberInput {
	name: string;
	email: string;
	personId: number | null;
	hidden: boolean;
	summary: boolean;
}

async function checkMember(input: MemberInput, id?: number) {
	if (!input.name.trim()) throw new BusinessError('Indiquez le nom.', 'name');
	if (!input.personId) return;
	const taken = await db().teamMember.findUnique({ where: { personId: input.personId } });
	if (taken && taken.id !== id) {
		throw new BusinessError(`Cette fiche de contact est déjà celle de ${taken.name}.`, 'personId');
	}
}

/** A volunteer without an account */
export async function addMember(input: MemberInput) {
	await checkMember(input);
	return db().$transaction(async (tx) => {
		const member = await tx.teamMember.create({ data: input });
		await recordActivity(tx, {
			action: 'Personne ajoutée aux actions',
			entityType: 'teamMember',
			entityId: member.id,
			detail: member.name
		});
		return member;
	});
}

export const getMember = (id: number) => db().teamMember.findUnique({ where: { id } });

export async function updateMember(id: number, input: MemberInput) {
	const member = await getMember(id);
	if (!member) throw new BusinessError('Personne introuvable.');
	await checkMember(input, id);
	// The name comes from the account or the employee record when there is one
	const linked = member.userId !== null || member.employeeId !== null;
	const data = linked ? { ...input, name: member.name } : input;
	return db().teamMember.update({ where: { id }, data });
}

/** The volunteer received an account: the one the account brought is the same person */
export async function linkAccount(id: number, userId: number) {
	const member = await getMember(id);
	if (!member || member.userId !== null) throw new BusinessError('Personne introuvable.');
	await db().$transaction(async (tx) => {
		const other = await tx.teamMember.findUnique({ where: { userId } });
		if (other?.employeeId && member.employeeId) {
			throw new BusinessError('Ce compte est déjà celui d’une autre personne de l’équipe.');
		}
		if (other) {
			await absorb(tx, id, other.id);
			if (other.employeeId) {
				await tx.teamMember.update({ where: { id }, data: { employeeId: other.employeeId } });
			}
		}
		await tx.teamMember.update({ where: { id }, data: { userId } });
	});
}

export const setSummary = (id: number, summary: boolean) =>
	db().teamMember.update({ where: { id }, data: { summary } });
