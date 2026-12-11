export const voucherCommissionBasisPoints = 250;
const toleranceCents = 60;

export interface Voucher {
	id: number;
	amountCents: number;
}

const net = (faceCents: number) =>
	faceCents - Math.round((faceCents * voucherCommissionBasisPoints) / 10_000);

/**
 * The vouchers a transfer from the issuer settles: their face value less its commission gives the
 * amount received. Vouchers are interchangeable, so the oldest ones are taken.
 */
export function settleVouchers(receivedCents: number, vouchers: Voucher[]) {
	const maxFace =
		Math.ceil(
			((receivedCents + toleranceCents) * 10_000) / (10_000 - voucherCommissionBasisPoints)
		) + 1;
	if (receivedCents <= 0 || vouchers.length * (maxFace + 1) > 40_000_000) return null;
	const width = maxFace + 1;
	const reach = new Uint8Array((vouchers.length + 1) * width);
	reach[vouchers.length * width] = 1;
	for (let i = vouchers.length - 1; i >= 0; i--) {
		const amount = vouchers[i]!.amountCents;
		for (let sum = 0; sum <= maxFace; sum++) {
			reach[i * width + sum] =
				reach[(i + 1) * width + sum] || (sum >= amount && reach[(i + 1) * width + sum - amount])
					? 1
					: 0;
		}
	}
	let face = -1;
	for (let sum = 1; sum <= maxFace; sum++) {
		if (!reach[sum]) continue;
		const gap = Math.abs(net(sum) - receivedCents);
		if (gap <= toleranceCents && (face < 0 || gap < Math.abs(net(face) - receivedCents)))
			face = sum;
	}
	if (face < 0) return null;
	const paymentIds: number[] = [];
	let left = face;
	for (let i = 0; i < vouchers.length && left > 0; i++) {
		const amount = vouchers[i]!.amountCents;
		if (amount <= left && reach[(i + 1) * width + left - amount]) {
			paymentIds.push(vouchers[i]!.id);
			left -= amount;
		}
	}
	return { paymentIds, commissionCents: face - receivedCents };
}
