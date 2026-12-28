import { parseHundredths } from '#lib/domain/money';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, id, keepOrigin } from '#lib/server/forms';
import { adminOnly, grantOr404 } from '#lib/server/grant-form';
import { fundableAssets, setGrantAssets } from '#lib/server/services/grants';

export const load = async ({ params, locals }) => {
	adminOnly(locals.user);
	const grant = await grantOr404(params.id);
	return {
		grant,
		assets: (await fundableAssets(grant.id)).filter(
			(asset) => asset.roomCents > 0 || asset.partCents !== null
		)
	};
};

export const actions = {
	default: action(async (data, { params, cookies, locals }) => {
		adminOnly(locals.user);
		const chosen = data.getAll('asset').map((value) => {
			const assetLineId = id.parse(value);
			const typed = String(data.get(`amount${assetLineId}`) ?? '').trim();
			const amountCents = typed ? parseHundredths(typed) : null;
			if (typed && amountCents === null) {
				throw new BusinessError('Indiquez un montant, par exemple 12,50.', `amount${assetLineId}`);
			}
			return { assetLineId, amountCents };
		});
		await setGrantAssets(Number(params.id), chosen);
		redirectWith(
			cookies,
			keepOrigin(data, `/exports/subventions/${params.id}`),
			'Matériel financé enregistré.'
		);
	})
};
