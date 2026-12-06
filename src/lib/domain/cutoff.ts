export interface CutoffLine {
	documentId: number;
	lineId: number;
	reference: string;
	customer: string;
	designation: string;
	productType: string;
	accountCode: string;
	netCents: number;
	serviceStart: string;
	serviceEnd: string;
	/** Part of the invoice paid so far, in basis points */
	paidBasisPoints: number;
}

export interface Proposal {
	key: string;
	kind: 'PREPAID' | 'VOUCHER';
	documentId: number;
	reference: string;
	customer: string;
	designation: string;
	accountCode: string;
	amountCents: number;
	note: string;
}

export const voucherPattern = /bon[\s_-]*cadeau|gift|voucher/i;

const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

/** Share of a service that falls after the year end, in basis points */
export function shareAfter(start: string, end: string, yearEnd: string) {
	if (!start || start > yearEnd) return 10000;
	if (!end || end <= yearEnd) return 0;
	const total = dayNumber(end) - dayNumber(start) + 1;
	return Math.round(((dayNumber(end) - dayNumber(yearEnd)) / total) * 10000);
}

const received = (line: CutoffLine) => Math.round((line.netCents * line.paidBasisPoints) / 10000);

export function cutoffProposals(lines: CutoffLine[], yearEnd: string) {
	const prepaid: Proposal[] = [];
	const vouchers: Proposal[] = [];
	let notPaidYet = 0;
	for (const line of lines) {
		const base = {
			documentId: line.documentId,
			reference: line.reference,
			customer: line.customer,
			designation: line.designation,
			accountCode: line.accountCode
		};
		const after = shareAfter(line.serviceStart, line.serviceEnd, yearEnd);
		if (line.serviceStart && after > 0) {
			const amountCents = Math.round((received(line) * after) / 10000);
			if (amountCents > 0) {
				prepaid.push({
					...base,
					key: `prepaid:${line.lineId}`,
					kind: 'PREPAID',
					amountCents,
					note: `Prestation du ${line.serviceStart.split('-').reverse().join('/')}`
				});
			} else if (line.netCents > 0) notPaidYet++;
			continue;
		}
		if (voucherPattern.test(`${line.productType} ${line.designation}`) && received(line) > 0) {
			vouchers.push({
				...base,
				key: `voucher:${line.lineId}`,
				kind: 'VOUCHER',
				amountCents: received(line),
				note: 'À cocher si le bon n’est pas encore utilisé'
			});
		}
	}
	return { prepaid, vouchers, notPaidYet };
}

export function totalsByAccount(proposals: Proposal[]) {
	const sums = new Map<string, number>();
	for (const proposal of proposals) {
		sums.set(proposal.accountCode, (sums.get(proposal.accountCode) ?? 0) + proposal.amountCents);
	}
	return [...sums.entries()].sort(([a], [b]) => a.localeCompare(b));
}
