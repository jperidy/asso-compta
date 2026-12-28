import { error } from '@sveltejs/kit';
import { isMonth } from '#lib/domain/payroll';
import { payrollPdf, pdfResponse } from '#lib/server/pdf/payroll';
import { payrollMonth } from '#lib/server/services/payroll';
import { directorOnly } from '#lib/server/worktime-pages';

export const GET = async ({ locals, url }) => {
	await directorOnly(locals.user);
	const month = url.searchParams.get('mois') ?? '';
	const sheets = isMonth(month) ? await payrollMonth(month) : [];
	if (!sheets.length) error(404, 'Aucune fiche pour ce mois.');
	return pdfResponse(await payrollPdf(sheets), `Éléments de paie ${month}.pdf`);
};
