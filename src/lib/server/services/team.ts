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
	const keep = await tx.teamMember.findUniqueOrThrow({ where: { id: keepId } });
	const drop = await tx.teamMember.findUniqueOrThrow({ where: { id: dropId } });
	await tx.teamAction.updateMany({
		where: { responsibleId: dropId },
		data: { responsibleId: keepId }
	});
	await tx.teamAction.updateMany({ where: { proposedId: dropId }, data: { proposedId: keepId } });
	await tx.teamAction.updateMany({ where: { formerId: dropId }, data: { formerId: keepId } });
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
	await tx.teamMember.update({
		where: { id: keepId },
		data: {
			email: keep.email || drop.email,
			personId: keep.personId ?? drop.personId,
			// Refused once is refused
			summary: keep.summary && drop.summary,
			summaryWeek: keep.summaryWeek > drop.summaryWeek ? keep.summaryWeek : drop.summaryWeek
		}
	});
}

const readPeople = () =>
	Promise.all([
		db().teamMember.findMany({ include: { user: true, employee: true } }),
		db().employee.findMany(),
		db().user.findMany()
	]);

const levelsOf = async (users: { id: number; access: string | null }[]) =>
	new Map(
		await Promise.all(
			users.map(
				async (user) =>
					[
						user.id,
						levelOf(await accessOfAccount(user as Parameters<typeof accessOfAccount>[0]))
					] as const
			)
		)
	);

const contributes = (level: string | undefined) => level === 'limited' || level === 'write';

/**
 * Accounts that follow actions and employees are part of the team without anyone typing them again:
 * what is missing is added. The employee record says which account is theirs: a link corrected there
 * is followed here, and never makes one person out of two employees.
 */
async function refreshMembers() {
	const [members, employees, users] = await readPeople();
	const levels = await levelsOf(users);
	const byEmployee = new Map(members.map((m) => [m.employeeId, m]));
	const byUser = new Map(members.map((m) => [m.userId, m]));
	const detach: ((tx: Tx) => Promise<unknown>)[] = [];
	const attach: ((tx: Tx) => Promise<unknown>)[] = [];

	for (const { id: employeeId, name, userId, active } of employees) {
		const own = byEmployee.get(employeeId);
		const account = userId ? byUser.get(userId) : undefined;
		// The record an account brought by itself, not yet anyone's of the working time
		const alone = account?.employeeId === null ? account : undefined;
		if (own) {
			if (own.userId !== userId) {
				if (own.userId !== null) {
					const data = { userId: null };
					detach.push((tx) => tx.teamMember.update({ where: { id: own.id }, data }));
				}
				if (alone) attach.push((tx) => absorb(tx, own.id, alone.id));
			}
			if (own.userId !== userId || own.name !== name) {
				attach.push((tx) =>
					tx.teamMember.update({ where: { id: own.id }, data: { name, userId } })
				);
			}
		} else if (alone) {
			const data = { name, employeeId };
			attach.push((tx) => tx.teamMember.update({ where: { id: alone.id }, data }));
		} else if (active || (userId && contributes(levels.get(userId)))) {
			attach.push((tx) => tx.teamMember.create({ data: { name, employeeId, userId } }));
		}
	}
	const employed = new Set(employees.map((employee) => employee.userId));
	for (const { id: userId, name, active } of users) {
		if (employed.has(userId)) continue;
		const own = byUser.get(userId);
		if (own?.employeeId === null) {
			if (own.name === name) continue;
			attach.push((tx) => tx.teamMember.update({ where: { id: own.id }, data: { name } }));
		} else if (active && contributes(levels.get(userId))) {
			attach.push((tx) => tx.teamMember.create({ data: { name, userId } }));
		}
	}
	const work = [...detach, ...attach];
	if (!work.length) return;
	try {
		await db().$transaction(async (tx) => {
			for (const change of work) await change(tx);
		});
	} catch (error) {
		// Another page added the same people at the same moment: they are there
		if (!['P2002', 'P2025', 'P2034'].includes((error as { code?: string }).code ?? '')) throw error;
	}
}

/** `refresh` adds the people who arrived since: left out where only a count is wanted */
export async function listMembers({ refresh = true } = {}): Promise<Member[]> {
	if (refresh) await refreshMembers();
	const [rows, , users] = await readPeople();
	const levels = await levelsOf(users);
	return rows
		.map((row) => {
			const level = row.user?.active ? levels.get(row.user.id) : undefined;
			const hasAccount = contributes(level);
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
				// Whoever left is no longer offered, unless their account still follows the actions
				available: !row.hidden && (hasAccount || (row.employee?.active ?? row.user?.active ?? true))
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
		contributes: contributes(level)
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

/** The account of an employee opens their hours: it takes the right to manage those */
export const mayLinkEmployee = ({ access }: Reader) => levelOnApp(access, 'equipe') === 'write';

/** The volunteer received an account: the one the account brought is the same person */
export async function linkAccount(user: Reader, id: number, userId: number) {
	const member = await getMember(id);
	if (!member || member.userId !== null) throw new BusinessError('Personne introuvable.');
	if (member.employeeId && !mayLinkEmployee(user)) {
		throw new BusinessError('Le compte d’un salarié se choisit dans Temps de travail.');
	}
	await db().$transaction(async (tx) => {
		const other = await tx.teamMember.findUnique({ where: { userId } });
		if (!other) throw new BusinessError('Choisissez un compte de la liste.', 'userId');
		if (other.employeeId && member.employeeId) {
			throw new BusinessError('Ce compte est déjà celui d’une autre personne de l’équipe.');
		}
		await absorb(tx, id, other.id);
		if (other.employeeId) {
			await tx.teamMember.update({ where: { id }, data: { employeeId: other.employeeId } });
		}
		await tx.teamMember.update({ where: { id }, data: { userId } });
		// The record of the working time is what says whose account it is
		if (member.employeeId) {
			await tx.employee.update({ where: { id: member.employeeId }, data: { userId } });
		}
	});
}

export const setSummary = (id: number, summary: boolean) =>
	db().teamMember.update({ where: { id }, data: { summary } });

/** What the summary of someone is written for: they are not there to ask for it */
export const viewerOf = ({ id, name, hasAccount, director }: Member): Viewer => ({
	memberId: id,
	name,
	director: director && hasAccount,
	contributes: hasAccount
});

export const nobody: Viewer = { memberId: null, name: '', director: false, contributes: false };
