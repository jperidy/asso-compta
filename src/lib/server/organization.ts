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
