import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { formatDate, today } from '#lib/domain/dates';
import { db } from '../db';
import type { payrollSheet } from '../services/payroll';
import { printer } from './printer';

type Sheet = Awaited<ReturnType<typeof payrollSheet>>;

const page = (sheet: Sheet, organization: string, last: boolean): Content => ({
	...(!last && { pageBreak: 'after' as const }),
	stack: [
		{ text: organization, color: '#475569' },
		...(sheet.closedOn
			? []
			: [{ text: 'BROUILLON, à valider avant de transmettre', bold: true, color: '#b91c1c' }]),
		{ text: `Éléments de paie, ${sheet.title.toLowerCase()}`, bold: true, fontSize: 16 },
		{ text: sheet.employee.name, bold: true, fontSize: 13, margin: [0, 4, 0, 12] },
		{
			layout: 'lightHorizontalLines',
			table: {
				widths: [190, '*'],
				body: sheet.lines.map(({ label, value }) => [{ text: label, bold: true }, value])
			}
		},
		{
			margin: [0, 12, 0, 0],
			color: '#475569',
			text: `${sheet.closedOn ? 'Fiche validée' : 'Brouillon établi'} le ${formatDate(sheet.closedOn || today())}${sheet.closedBy ? ` par ${sheet.closedBy}` : ''}.`
		}
	]
});

export async function payrollPdf(sheets: Sheet[]): Promise<Buffer> {
	const name = (await db().organization.findFirst())?.name ?? '';
	const definition: TDocumentDefinitions = {
		language: 'fr-FR',
		info: { title: `Éléments de paie, ${sheets[0]?.title ?? ''}` },
		pageSize: 'A4',
		pageMargins: [40, 40, 40, 40],
		defaultStyle: { font: 'Roboto', fontSize: 10 },
		content: sheets.map((sheet, index) => page(sheet, name, index === sheets.length - 1))
	};
	return printer().createPdf(definition).getBuffer();
}

export const pdfResponse = (content: Buffer, fileName: string) =>
	new Response(new Uint8Array(content), {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`
		}
	});
