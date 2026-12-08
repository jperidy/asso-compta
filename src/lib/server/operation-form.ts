import { hundredths } from './forms';

export const positiveAmount = hundredths.refine(
	(value) => value > 0,
	'Le montant doit être positif.'
);
