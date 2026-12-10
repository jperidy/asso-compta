import { formatDate, isIsoDate, today } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';

export async function lockedUntil() {
	const organization = await db().organization.findUniqueOrThrow({
		where: { id: 1 },
		select: { lockedUntil: true }
	});
	return organization.lockedUntil;
}

/** Moving the lock forward needs nothing; moving it back or removing it needs a reason */
export async function setLock(date: string, reason: string) {
	if (date && !isIsoDate(date)) throw new BusinessError('Indiquez une date valide.');
	if (date > today())
		throw new BusinessError('On ne verrouille pas une période qui n’est pas passée.');
	await db().$transaction(async (tx) => {
		const current = (
			await tx.organization.findUniqueOrThrow({ where: { id: 1 }, select: { lockedUntil: true } })
		).lockedUntil;
		const backwards = Boolean(current) && date < current;
		if (backwards && !reason.trim()) {
			throw new BusinessError('Indiquez pourquoi la période est déverrouillée.');
		}
		await tx.organization.update({ where: { id: 1 }, data: { lockedUntil: date } });
		await recordActivity(tx, {
			action: backwards ? 'UNLOCK' : 'LOCK',
			entityType: 'PERIOD',
			detail: backwards
				? `${current ? formatDate(current) : '-'} -> ${date ? formatDate(date) : 'aucun verrou'} : ${reason.trim()}`
				: `jusqu’au ${formatDate(date)}`
		});
	});
}
