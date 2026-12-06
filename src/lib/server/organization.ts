import { parseDisabled, serializeDisabled } from '#lib/domain/modules';
import { db } from './db';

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
