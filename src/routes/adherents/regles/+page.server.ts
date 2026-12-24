import { z } from 'zod';
import { checkRule, describeRule, type ValidityRule } from '#lib/domain/members';
import { redirectWith } from '#lib/server/flash';
import { action, checkbox, parse } from '#lib/server/forms';
import { saveValidityRules, titleRules, validityRules } from '#lib/server/services/members';

export const load = async () => ({ rules: await validityRules(), titleRules: await titleRules() });

const num = z.coerce.number().int();
const readRule = (data: FormData, prefix: string): ValidityRule => {
	const read = parse(
		{
			[`${prefix}StartDay`]: num,
			[`${prefix}StartMonth`]: num,
			[`${prefix}EndDay`]: num,
			[`${prefix}EndMonth`]: num,
			[`${prefix}EndNextYear`]: checkbox,
			[`${prefix}GraceDays`]: num
		},
		data
	) as Record<string, number | boolean>;
	return {
		startDay: read[`${prefix}StartDay`] as number,
		startMonth: read[`${prefix}StartMonth`] as number,
		endDay: read[`${prefix}EndDay`] as number,
		endMonth: read[`${prefix}EndMonth`] as number,
		endNextYear: read[`${prefix}EndNextYear`] as boolean,
		graceDays: read[`${prefix}GraceDays`] as number
	};
};

export const actions = {
	default: action(async (data, { cookies }) => {
		await saveValidityRules({ membership: readRule(data, 'm'), licence: readRule(data, 'l') });
		redirectWith(
			cookies,
			'/adherents',
			'Règles de validité enregistrées : les états sont recalculés.'
		);
	})
};
