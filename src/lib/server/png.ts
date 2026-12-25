import { crc32, deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export interface Image {
	width: number;
	height: number;
	/** 4 bytes per pixel: red, green, blue, alpha */
	rgba: Uint8Array;
}

const samplesOf = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as const;

function unfilter(data: Buffer, width: number, height: number, bitsPerPixel: number) {
	const bpp = Math.max(1, bitsPerPixel >> 3);
	const stride = Math.ceil((width * bitsPerPixel) / 8);
	const out = Buffer.alloc(stride * height);
	for (let y = 0; y < height; y++) {
		const type = data[y * (stride + 1)]!;
		const line = data.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
		for (let x = 0; x < stride; x++) {
			const left = x >= bpp ? out[y * stride + x - bpp]! : 0;
			const up = y ? out[(y - 1) * stride + x]! : 0;
			const upLeft = y && x >= bpp ? out[(y - 1) * stride + x - bpp]! : 0;
			let predictor = 0;
			if (type === 1) predictor = left;
			else if (type === 2) predictor = up;
			else if (type === 3) predictor = (left + up) >> 1;
			else if (type === 4) {
				const p = left + up - upLeft;
				const pa = Math.abs(p - left);
				const pb = Math.abs(p - up);
				const pc = Math.abs(p - upLeft);
				predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
			} else if (type > 4) throw new Error('filter');
			out[y * stride + x] = (line[x]! + predictor) & 255;
		}
	}
	return { raw: out, stride };
}

/** Reads a PNG that is not interlaced and has at most 8 bits per sample; null for anything else */
export function decodePng(file: Buffer): Image | null {
	try {
		if (file.length < 33 || !file.subarray(0, 8).equals(SIGNATURE)) return null;
		let width = 0;
		let height = 0;
		let depth = 0;
		let colorType = 0;
		let palette: Uint8Array = Buffer.alloc(0);
		let transparency: Uint8Array = Buffer.alloc(0);
		const parts: Buffer[] = [];
		for (let at = 8; at + 8 <= file.length;) {
			const length = file.readUInt32BE(at);
			const type = file.toString('latin1', at + 4, at + 8);
			const body = file.subarray(at + 8, at + 8 + length);
			if (type === 'IHDR') {
				width = body.readUInt32BE(0);
				height = body.readUInt32BE(4);
				depth = body[8]!;
				colorType = body[9]!;
				if (body[12] !== 0) return null;
			} else if (type === 'PLTE') palette = body;
			else if (type === 'tRNS') transparency = body;
			else if (type === 'IDAT') parts.push(body);
			else if (type === 'IEND') break;
			at += 12 + length;
		}
		const samples = samplesOf[colorType as keyof typeof samplesOf];
		if (!samples || depth > 8 || !width || !height || width * height > 25_000_000) return null;
		if ((colorType === 2 || colorType === 4 || colorType === 6) && depth !== 8) return null;
		const { raw, stride } = unfilter(
			inflateSync(Buffer.concat(parts)),
			width,
			height,
			samples * depth
		);
		const rgba = new Uint8Array(width * height * 4);
		const keyed =
			colorType === 0 && transparency.length >= 2 ? (transparency[0]! << 8) | transparency[1]! : -1;
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const o = (y * width + x) * 4;
				const row = y * stride;
				const unit = (index: number) => {
					const bit = index * depth;
					return (raw[row + (bit >> 3)]! >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
				};
				if (colorType === 6) {
					for (let c = 0; c < 4; c++) rgba[o + c] = raw[row + x * 4 + c]!;
				} else if (colorType === 2) {
					for (let c = 0; c < 3; c++) rgba[o + c] = raw[row + x * 3 + c]!;
					rgba[o + 3] = 255;
				} else if (colorType === 4) {
					rgba[o] = rgba[o + 1] = rgba[o + 2] = raw[row + x * 2]!;
					rgba[o + 3] = raw[row + x * 2 + 1]!;
				} else if (colorType === 3) {
					const index = unit(x);
					for (let c = 0; c < 3; c++) rgba[o + c] = palette[index * 3 + c] ?? 0;
					rgba[o + 3] = index < transparency.length ? transparency[index]! : 255;
				} else {
					const value = unit(x);
					const grey = depth === 8 ? value : Math.round((value * 255) / ((1 << depth) - 1));
					rgba[o] = rgba[o + 1] = rgba[o + 2] = grey;
					rgba[o + 3] = value === keyed ? 0 : 255;
				}
			}
		}
		return { width, height, rgba };
	} catch {
		return null;
	}
}

function chunk(type: string, body: Buffer) {
	const head = Buffer.alloc(8);
	head.writeUInt32BE(body.length, 0);
	head.write(type, 4, 'latin1');
	const tail = Buffer.alloc(4);
	tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
	return Buffer.concat([head, body, tail]);
}

export function encodePng({ width, height, rgba }: Image) {
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header[8] = 8;
	header[9] = 6;
	const lines = Buffer.alloc((width * 4 + 1) * height);
	for (let y = 0; y < height; y++)
		Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(
			lines,
			y * (width * 4 + 1) + 1
		);
	return Buffer.concat([
		SIGNATURE,
		chunk('IHDR', header),
		chunk('IDAT', deflateSync(lines)),
		chunk('IEND', Buffer.alloc(0))
	]);
}

/**
 * The logo for a dark band: dark strokes turn white and light areas turn transparent, so a black
 * logo on white or on nothing reads on the brand colour. Null when the file is not a PNG this can read.
 */
export function whiteLogo(file: Buffer) {
	const image = decodePng(file);
	if (!image) return null;
	const { rgba } = image;
	for (let o = 0; o < rgba.length; o += 4) {
		const light = (rgba[o]! * 0.2126 + rgba[o + 1]! * 0.7152 + rgba[o + 2]! * 0.0722) / 255;
		rgba[o + 3] = Math.round(rgba[o + 3]! * (1 - light));
		rgba[o] = rgba[o + 1] = rgba[o + 2] = 255;
	}
	return encodePng(image);
}
