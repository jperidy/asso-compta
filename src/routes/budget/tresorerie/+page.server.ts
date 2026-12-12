import { longHistory, overview } from '#lib/server/services/bank';
import { budgetReport } from '#lib/server/services/budget';

export const load = async ({ url }) => {
	const [report, bank, long] = await Promise.all([
		budgetReport(
			Number(url.searchParams.get('annee')) || undefined,
			url.searchParams.get('base') === 'previous' ? 'previous' : 'smoothed'
		),
		overview(),
		longHistory()
	]);
	const asked = url.searchParams.getAll('courbe').map(Number).filter(Boolean);
	const latest = Number(long.points.at(-1)?.date.slice(0, 4) ?? report.year);
	return {
		...report,
		history: long.points,
		completeSince: long.completeSince,
		accounts: bank.accounts.map(({ id, name, balanceCents }) => ({ id, name, balanceCents })),
		curves: asked.length ? asked : [latest, latest - 1, latest - 2]
	};
};
