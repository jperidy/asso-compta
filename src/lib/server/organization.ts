import { defaultCashWords, parseCashWords } from '#lib/domain/cash-words';
import { parseDisabled, serializeDisabled } from '#lib/domain/modules';
import { db } from './db';
import { BusinessError } from './errors';

export async function organizationView() {
	const { logo, logoMimeType, ...organization } = await db().organization.findUniqueOrThrow({
		where: { id: 1 }
	});
	return {
		...organization,
		logoUrl: logo ? `data:${logoMimeType};base64,${Buffer.from(logo).toString('base64')}` : ''
	};
}

export async function isSetupComplete() {
	const organization = await db().organization.findUnique({
		where: { id: 1 },
		select: { setupCompletedAt: true }
	});
	return Boolean(organization?.setupCompletedAt);
}

export async function completeSetup() {
	await db().organization.update({ where: { id: 1 }, data: { setupCompletedAt: new Date() } });
}

let cached: { at: number; disabled: string[] } | undefined;

/** Read on every request: kept for a few seconds, and dropped when the modules change */
export async function disabledModules() {
	if (cached && Date.now() - cached.at < 5000) return cached.disabled;
	const row = await db().organization.findUnique({
		where: { id: 1 },
		select: { disabledModules: true }
	});
	cached = { at: Date.now(), disabled: parseDisabled(row?.disabledModules ?? '') };
	return cached.disabled;
}

export async function setDisabledModules(ids: string[]) {
	await db().organization.update({
		where: { id: 1 },
		data: { disabledModules: serializeDisabled(ids) }
	});
	cached = undefined;
}

export async function cashWordsText() {
	const row = await db().organization.findUnique({
		where: { id: 1 },
		select: { cashWords: true }
	});
	return row?.cashWords ?? defaultCashWords;
}

export async function setCashWords(text: string) {
	const words = parseCashWords(text);
	if (words.join(', ').length > 1000) throw new BusinessError('La liste est trop longue.');
	await db().organization.update({ where: { id: 1 }, data: { cashWords: words.join(', ') } });
}

export const resetCashWords = () =>
	db().organization.update({ where: { id: 1 }, data: { cashWords: defaultCashWords } });

export async function cashAlertDays() {
	const row = await db().organization.findUnique({
		where: { id: 1 },
		select: { cashAlertDays: true }
	});
	return row?.cashAlertDays ?? 10;
}

export async function setCashAlertDays(days: number) {
	if (!Number.isInteger(days) || days < 1 || days > 365) {
		throw new BusinessError('Indiquez un nombre de jours entre 1 et 365.');
	}
	await db().organization.update({ where: { id: 1 }, data: { cashAlertDays: days } });
}
