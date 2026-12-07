import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import { formatDate } from '#lib/domain/dates';
import { documentKinds } from '#lib/domain/labels';
import { activityDetails, documentConditions } from '#lib/domain/sales-text';
import { formatEuros } from '#lib/domain/money';
import { formatQuantity, lineTotal, totals } from '#lib/domain/sales';
import { BusinessError } from '../errors';
import { getSale } from '../services/sales';
import { getOrganization } from '../services/directory';

type Sale = NonNullable<Awaited<ReturnType<typeof getSale>>>;
type Organization = Awaited<ReturnType<typeof getOrganization>>;
type Recipient = Pick<Sale['contact'], 'name' | 'attention' | 'address' | 'zipCode' | 'city'>;

// pdfmake only ships a CommonJS singleton, loaded here with its bundled fonts
function printer() {
	const require = createRequire(import.meta.url);
	const pdfmake = require('pdfmake');
	const fonts = join(dirname(require.resolve('pdfmake/package.json')), 'fonts', 'Roboto');
	pdfmake.setFonts({
		Roboto: {
			normal: join(fonts, 'Roboto-Regular.ttf'),
			bold: join(fonts, 'Roboto-Medium.ttf'),
			italics: join(fonts, 'Roboto-Italic.ttf'),
			bolditalics: join(fonts, 'Roboto-MediumItalic.ttf')
		}
	});
	pdfmake.setUrlAccessPolicy(() => false);
	pdfmake.setLocalAccessPolicy((path: string) => path.startsWith(fonts));
	return pdfmake;
}

const present = (...parts: (string | false | null | undefined)[]) =>
	parts.filter(Boolean) as string[];

export function definition(
	sale: Sale,
	issuer: Organization,
	recipient: Recipient,
	logo?: string
): TDocumentDefinitions {
	const kind = documentKinds[sale.kind];
	const title = `${kind} ${sale.number ?? '(brouillon)'}`;
	const sum = totals(sale.lines, sale.discountBasisPoints);
	const quantity = (value: number) => (value / 100).toLocaleString('fr-FR');
	const amount = (cents: number) => ({ text: formatEuros(cents), alignment: 'right' as const });
	const summary = (label: string, cents: number, bold = false) => [
		{ text: label, colSpan: 3, alignment: 'right' as const, bold },
		'',
		'',
		{ ...amount(cents), bold }
	];
	// Orders come from outside tools, which print their own documents
	const own = { ...sale, kind: sale.kind as Exclude<typeof sale.kind, 'ORDER'> };
	const details = activityDetails(own);
	const conditions = documentConditions(own, issuer, sale.source?.number);
	return {
		language: 'fr-FR',
		info: { title, author: issuer.name, subject: sale.subject },
		pageMargins: [48, 48, 48, 64],
		defaultStyle: { fontSize: 10, color: '#1f2937' },
		watermark: sale.number ? undefined : { text: 'BROUILLON', opacity: 0.08 },
		footer: {
			text: present(
				issuer.name,
				issuer.siret && `SIRET ${issuer.siret}`,
				issuer.apeCode && `APE ${issuer.apeCode}`,
				issuer.extraRegistration
			).join(' · '),
			alignment: 'center',
			fontSize: 8,
			margin: [48, 16, 48, 0]
		},
		content: [
			{
				columns: [
					[
						...(logo ? [{ image: logo, fit: [140, 70] as [number, number] }] : []),
						{ text: issuer.name, bold: true, fontSize: 13 },
						...present(
							issuer.address,
							`${issuer.zipCode} ${issuer.city}`.trim(),
							issuer.phone,
							issuer.email
						)
					],
					{
						alignment: 'right',
						stack: [
							{ text: title, fontSize: 18, bold: true },
							`Date : ${formatDate(sale.issueDate)}`
						]
					}
				]
			},
			{
				margin: [260, 24, 0, 16],
				stack: [
					{ text: recipient.name, bold: true },
					...present(
						recipient.attention && `À l’attention de ${recipient.attention}`,
						recipient.address,
						`${recipient.zipCode} ${recipient.city}`.trim()
					)
				]
			},
			{ text: `Objet : ${sale.subject}`, bold: true, margin: [0, 0, 0, 4] },
			...details,
			{
				margin: [0, 16, 0, 16],
				layout: 'lightHorizontalLines',
				table: {
					headerRows: 1,
					widths: ['*', 90, 80, 80],
					body: [
						['Désignation', 'Quantité', 'Prix unitaire', 'Montant'].map((text) => ({
							text,
							bold: true
						})),
						...sale.lines.map((line) => [
							line.designation,
							formatQuantity(line.quantityHundredths, line.unit),
							amount(line.unitPriceCents),
							amount(lineTotal(line))
						]),
						...(sum.discountCents
							? [
									summary('Sous-total', sum.subtotalCents),
									summary(`Remise ${quantity(sale.discountBasisPoints)} %`, -sum.discountCents)
								]
							: []),
						summary('Total', sum.totalCents, true)
					]
				}
			},
			...conditions.map((text) => ({
				text,
				margin: [0, 0, 0, 4] as [number, number, number, number]
			})),
			...(sale.kind === 'QUOTE'
				? [
						{
							text: 'Bon pour accord (date, signature, cachet) :',
							margin: [260, 32, 0, 0] as [number, number, number, number]
						}
					]
				: [])
		]
	};
}

export async function salesPdf(id: number) {
	const sale = await getSale(id);
	if (!sale) throw new BusinessError('Document introuvable.');
	if (sale.externalSystem) {
		throw new BusinessError(`La facture de cette vente est émise par ${sale.externalSystem}.`);
	}
	const organization = await getOrganization();
	const snapshot = sale.issuedSnapshot ? JSON.parse(sale.issuedSnapshot) : null;
	const issuer: Organization = snapshot?.issuer ?? organization;
	const logo =
		organization.logo && organization.logoMimeType !== 'image/webp'
			? `data:${organization.logoMimeType};base64,${Buffer.from(organization.logo).toString('base64')}`
			: undefined;
	const content: Buffer = await printer()
		.createPdf(definition(sale, issuer, snapshot?.recipient ?? sale.contact, logo))
		.getBuffer();
	return { content, fileName: `${sale.number ?? `brouillon-${sale.id}`}.pdf` };
}
