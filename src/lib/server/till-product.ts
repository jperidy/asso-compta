import { checkbox, files, hundredths, parse, required } from './forms';

/** What the product form of the till sends */
export function readTillProduct(data: FormData) {
	const { unitPrice, ...input } = parse(
		{
			name: required,
			unit: required,
			unitPrice: hundredths,
			atCounter: checkbox,
			active: checkbox
		},
		data
	);
	return { input: { ...input, unitPriceCents: unitPrice }, picture: files(data, 'photo')[0] };
}
