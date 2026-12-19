import { error } from '@sveltejs/kit';
import { fecFileName, toFec } from '#lib/domain/fec';
import {
	accountantArchive,
	generalLedgerCsv,
	incomeStatementCsv,
	journalCsv,
	ledgerRows,
	trialBalanceCsv
} from '#lib/server/exports/accounting';
import { db } from '#lib/server/db';
import { recordExport } from '#lib/server/services/export-log';
import { inventoryWorkbook } from '#lib/server/services/register';
import { getOrganization } from '#lib/server/services/directory';

const csv = {
	journal: journalCsv,
	'grand-livre': generalLedgerCsv,
	balance: trialBalanceCsv,
	resultat: incomeStatementCsv
};

const download = (content: string | Uint8Array<ArrayBuffer>, name: string, type: string) =>
	new Response(content, {
		headers: { 'content-type': type, 'content-disposition': `attachment; filename="${name}"` }
	});

export const GET = async ({ url }) => {
	const year = await db().fiscalYear.findUnique({
		where: { id: Number(url.searchParams.get('exercice')) }
	});
	if (!year) error(404, 'Exercice introuvable.');
	const format = url.searchParams.get('format') ?? '';
	if (format === 'archive') {
		const archive = await accountantArchive(year.id);
		await recordExport(year.id, format);
		return download(new Uint8Array(archive.content), archive.fileName, 'application/zip');
	}
	if (format === 'inventaire') {
		const { content, label } = await inventoryWorkbook(Number(year.startDate.slice(0, 4)));
		await recordExport(year.id, format);
		return download(
			new Uint8Array(content),
			`inventaire-des-immobilisations-${label}.xlsx`,
			'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
		);
	}
	const rows = await ledgerRows(year.id);
	if (format === 'fec' || Object.hasOwn(csv, format)) await recordExport(year.id, format);
	if (format === 'fec') {
		const { siret } = await getOrganization();
		return download(toFec(rows), fecFileName(siret, year.endDate), 'text/plain; charset=utf-8');
	}
	if (Object.hasOwn(csv, format)) {
		return download(
			csv[format as keyof typeof csv](rows),
			`${format}-${year.label}.csv`,
			'text/csv; charset=utf-8'
		);
	}
	error(400, 'Format inconnu.');
};
