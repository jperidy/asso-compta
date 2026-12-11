import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { amountInWords } from '#lib/domain/amount-words';
import { formatDate } from '#lib/domain/dates';
import { receiptModes, receiptNatures } from '#lib/domain/donations';
import { formatEuros } from '#lib/domain/money';
import { receiptDocument } from '../services/donations';
import { printer } from './printer';

type Receipt = Awaited<ReturnType<typeof receiptDocument>>;

const mark = (checked: boolean) => (checked ? '[X]' : '[  ]');
const heading = (text: string): Content => ({
	text,
	bold: true,
	fontSize: 12,
	margin: [0, 14, 0, 4]
});

const checks = (labels: Record<string, string>, chosen: string): Content => ({
	ul: Object.entries(labels).map(([key, label]) => `${mark(key === chosen)} ${label}`),
	type: 'none'
});

export function definition({
	gift,
	receipt,
	organization,
	registry
}: Receipt): TDocumentDefinitions {
	const address = [organization.address, `${organization.zipCode} ${organization.city}`.trim()];
	const donorAddress = [receipt.donorAddress, `${receipt.donorZipCode} ${receipt.donorCity}`.trim()]
		.filter(Boolean)
		.join(', ');
	return {
		language: 'fr-FR',
		info: { title: `Reçu ${receipt.number}` },
		pageSize: 'A4',
		pageMargins: [40, 40, 40, 40],
		defaultStyle: { font: 'Roboto', fontSize: 10 },
		content: [
			{
				columns: [
					{
						text: 'Reçu des dons et versements effectués par les particuliers au titre des articles 200 et 978 du code général des impôts',
						bold: true,
						fontSize: 13
					},
					{ text: `Numéro d’ordre du reçu\n${receipt.number}`, alignment: 'right', bold: true }
				]
			},
			heading('Organisme bénéficiaire des dons et versements'),
			{ text: [{ text: 'Nom ou dénomination : ', bold: true }, organization.name] },
			{ text: [{ text: 'Numéro SIREN ou RNA : ', bold: true }, registry] },
			{ text: [{ text: 'Adresse : ', bold: true }, address.filter(Boolean).join(', ')] },
			{ text: [{ text: 'Objet : ', bold: true }, organization.purpose] },
			{
				margin: [0, 6, 0, 0],
				text: `${mark(true)} Œuvre ou organisme d’intérêt général ayant un caractère philanthropique, éducatif, scientifique, social, humanitaire, sportif, familial, culturel ou concourant à la mise en valeur du patrimoine artistique, à la défense de l’environnement naturel ou à la diffusion de la culture, de la langue et des connaissances scientifiques françaises : association loi 1901`
			},
			heading('Donateur'),
			{ text: [{ text: 'Nom et prénoms : ', bold: true }, receipt.donorName] },
			{ text: [{ text: 'Adresse : ', bold: true }, donorAddress] },
			{
				margin: [0, 14, 0, 0],
				text: [
					'Le bénéficiaire reconnaît avoir reçu des dons et versements ouvrant droit à réduction d’impôt d’un montant de : ',
					{ text: formatEuros(gift.amountCents), bold: true }
				]
			},
			{
				text: [{ text: 'Somme en toutes lettres : ', bold: true }, amountInWords(gift.amountCents)]
			},
			{ text: [{ text: 'Date du versement ou du don : ', bold: true }, formatDate(gift.date)] },
			{
				margin: [0, 10, 0, 0],
				text: 'Le bénéficiaire certifie sur l’honneur que les dons et versements qu’il reçoit ouvrent droit à la réduction d’impôt prévue à l’article :'
			},
			{ text: `${mark(true)} 200 du CGI     ${mark(false)} 978 du CGI` },
			heading('Forme du don'),
			{
				text: `${mark(false)} Acte authentique   ${mark(false)} Acte sous seing privé   ${mark(true)} Déclaration de don manuel   ${mark(false)} Autres`
			},
			heading('Nature du don'),
			checks(receiptNatures, receipt.nature),
			...(receipt.nature === 'CASH_GIFT'
				? [
						heading('En cas de don en numéraire, mode de versement du don'),
						checks(receiptModes, receipt.paymentMode)
					]
				: []),
			{
				margin: [260, 24, 0, 0],
				stack: [
					{ text: `Date et signature : ${formatDate(receipt.issuedOn)}`, bold: true },
					{ text: ' ', margin: [0, 30, 0, 0] }
				]
			},
			{
				margin: [0, 24, 0, 0],
				fontSize: 8,
				text: 'L’organisme bénéficiaire peut cocher une ou plusieurs cases, étant entendu que la fraction du montant donné qui ouvre droit à la réduction d’IFI prévue à l’article 978 du CGI ne peut ouvrir droit à la réduction d’IR prévue à l’article 200 du CGI et inversement. En application de l’article L. 80 C du livre des procédures fiscales, il peut demander à l’administration s’il relève de l’une des catégories d’organismes mentionnées à l’article 200 du code général des impôts. Il est rappelé que le fait de délivrer sciemment des documents permettant à un contribuable d’obtenir indûment une réduction d’impôt entraîne l’application de l’amende prévue à l’article 1740 A du code général des impôts.'
			}
		]
	};
}

export async function receiptPdf(operationId: number) {
	const document = await receiptDocument(operationId);
	const content: Buffer = await printer().createPdf(definition(document)).getBuffer();
	return { content, fileName: `${document.receipt.number}.pdf` };
}
