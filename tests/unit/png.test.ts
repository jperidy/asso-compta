import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodePng, encodePng, whiteLogo } from '../../src/lib/server/png';

const pixels = [
	[0, 0, 0, 255],
	[255, 255, 255, 255],
	[0, 0, 0, 0],
	[128, 128, 128, 255]
];
const sample = () => encodePng({ width: 2, height: 2, rgba: Uint8Array.from(pixels.flat()) });

describe('png', () => {
	it('writes and reads back the same pixels', () => {
		const image = decodePng(sample())!;
		expect([...image.rgba]).toEqual(pixels.flat());
	});

	it('turns dark strokes white and light areas transparent', () => {
		const image = decodePng(whiteLogo(sample())!)!;
		const px = (i: number) => [...image.rgba.slice(i * 4, i * 4 + 4)];
		expect(px(0)).toEqual([255, 255, 255, 255]);
		expect(px(1)[3]).toBe(0);
		expect(px(2)[3]).toBe(0);
		expect(px(3)[3]).toBeGreaterThan(100);
		expect(px(3)[3]).toBeLessThan(160);
		expect(px(3).slice(0, 3)).toEqual([255, 255, 255]);
	});

	it('reads a palette image with a transparent entry, in the filtered form PNG tools write', () => {
		const header = Buffer.alloc(13);
		header.writeUInt32BE(2, 0);
		header.writeUInt32BE(1, 4);
		header[8] = 8;
		header[9] = 3;
		const chunk = (type: string, body: Buffer) => {
			const head = Buffer.alloc(8);
			head.writeUInt32BE(body.length, 0);
			head.write(type, 4, 'latin1');
			return Buffer.concat([head, body, Buffer.alloc(4)]);
		};
		const file = Buffer.concat([
			Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
			chunk('IHDR', header),
			chunk('PLTE', Buffer.from([0, 0, 0, 255, 255, 255])),
			chunk('tRNS', Buffer.from([255, 0])),
			chunk('IDAT', deflateSync(Buffer.from([1, 0, 1]))),
			chunk('IEND', Buffer.alloc(0))
		]);
		const image = decodePng(file)!;
		expect([...image.rgba]).toEqual([0, 0, 0, 255, 255, 255, 255, 0]);
	});

	it('leaves alone what it cannot read', () => {
		expect(whiteLogo(Buffer.from('pas une image'))).toBeNull();
		expect(whiteLogo(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBeNull();
	});
});
