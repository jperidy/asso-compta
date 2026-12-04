export const today = (now = new Date()) =>
	new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);

export function isIsoDate(value: string) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function addDays(date: string, days: number) {
	const result = new Date(`${date}T00:00:00Z`);
	result.setUTCDate(result.getUTCDate() + days);
	return result.toISOString().slice(0, 10);
}

export const formatDate = (date: string) => date.split('-').reverse().join('/');

export function fiscalYearBounds(date: string, startMonth: number) {
	const year = Number(date.slice(0, 4));
	const startYear = Number(date.slice(5, 7)) >= startMonth ? year : year - 1;
	const month = String(startMonth).padStart(2, '0');
	const startDate = `${startYear}-${month}-01`;
	const endDate = addDays(`${startYear + 1}-${month}-01`, -1);
	const label = startMonth === 1 ? String(startYear) : `${startYear}-${startYear + 1}`;
	return { label, startDate, endDate };
}
