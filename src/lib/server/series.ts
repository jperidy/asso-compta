import { paymentMethods } from '#lib/domain/labels';

/** What a form keeps for the next entry of a series: the date and the way of payment, read back from the address */
export function seriesDefaults(url: URL, fallbackDate: string) {
	const date = url.searchParams.get('date') ?? '';
	const method = url.searchParams.get('moyen') ?? '';
	return {
		date: /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= fallbackDate ? date : fallbackDate,
		method: method in paymentMethods ? method : undefined
	};
}

export function seriesAddress(path: string, date: string, method: string) {
	return `${path}?${new URLSearchParams({ date, moyen: method, suite: '1' })}`;
}
