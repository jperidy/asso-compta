import { payrollPdf, pdfResponse } from '#lib/server/pdf/payroll';
import { payrollSheet } from '#lib/server/services/payroll';
import { sheetFor } from '#lib/server/worktime-pages';

export const GET = async ({ locals, params }) => {
	const { employee, month } = await sheetFor(locals.user, params);
	const content = await payrollPdf([await payrollSheet(employee.id, month)]);
	return pdfResponse(content, `Éléments de paie ${month} ${employee.name}.pdf`);
};
