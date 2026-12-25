import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { decodePng, encodePng } from '#lib/server/png';
import { brandOf } from '#lib/server/services/mail-campaign';
import { GET } from '../../src/routes/communication/logo/+server';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
const black = encodePng({ width: 1, height: 1, rgba: Uint8Array.from([0, 0, 0, 255]) });

beforeAll(async () => {
	context = await freshDatabase();
	await db().organization.update({
		where: { id: 1 },
		data: { logo: black, logoMimeType: 'image/png' }
	});
});
afterAll(async () => context.dispose());

const served = async () => {
	const response = await (GET as () => Promise<Response>)();
	return Buffer.from(await response.arrayBuffer());
};

describe('the logo of the messages', () => {
	it('is drawn in white on the band, unless the setting is off', async () => {
		expect([...decodePng(await served())!.rgba]).toEqual([255, 255, 255, 255]);
		expect((await brandOf()).logoUrl).toMatch(/logo\?v=\d+w$/);
		await db().organization.update({ where: { id: 1 }, data: { mailLogoWhite: false } });
		expect([...decodePng(await served())!.rgba]).toEqual([0, 0, 0, 255]);
		expect((await brandOf()).logoUrl).toMatch(/logo\?v=\d+$/);
	});
	it('serves a logo that is not a PNG as it is', async () => {
		const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
		await db().organization.update({
			where: { id: 1 },
			data: { logo: jpeg, logoMimeType: 'image/jpeg', mailLogoWhite: true }
		});
		expect(await served()).toEqual(jpeg);
	});
});
