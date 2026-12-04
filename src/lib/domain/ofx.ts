import { isIsoDate } from './dates';
import { parseHundredths } from './money';

export interface StatementLine {
	fitid: string;
	date: string;
	amountCents: number;
	label: string;
	reference: string;
}

export interface Statement {
	bankId: string;
	branchId: string;
	number: string;
	savings: boolean;
	start: string;
	balanceCents: number;
	balanceDate: string;
	lines: StatementLine[];
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

// Version 1 files are SGML where leaf elements are not closed, version 2 files are XML
const value = (block: string, tag: string) =>
	(new RegExp(`<${tag}>([^<\\r\\n]*)`).exec(block)?.[1] ?? '')
		.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => entities[name]!)
		.trim();

function date(raw: string) {
	const result = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
	if (!isIsoDate(result)) throw new Error('Le fichier contient une date illisible.');
	return result;
}

function amount(raw: string) {
	const result = parseHundredths(raw.replace(/^\+/, ''));
	if (result === null) throw new Error('Le fichier contient un montant illisible.');
	return result;
}

function line(block: string): StatementLine {
	const fitid = value(block, 'FITID');
	if (!fitid) throw new Error('Une opération du fichier n’a pas d’identifiant.');
	const label = `${value(block, 'NAME')} ${value(block, 'MEMO')}`.replace(/\s+/g, ' ').trim();
	return {
		fitid,
		date: date(value(block, 'DTPOSTED')),
		amountCents: amount(value(block, 'TRNAMT')),
		label: label || 'Opération sans libellé',
		reference: value(block, 'CHECKNUM')
	};
}

export function parseOfx(content: string): Statement[] {
	const statements = content
		.split('<STMTRS>')
		.slice(1)
		.map((block) => {
			const currency = value(block, 'CURDEF');
			if (currency !== 'EUR') throw new Error('Seuls les comptes en euros sont pris en charge.');
			const balance = block.split('<LEDGERBAL>')[1] ?? '';
			const number = value(block, 'ACCTID');
			if (!number || !balance) throw new Error('Relevé incomplet : compte ou solde absent.');
			return {
				bankId: value(block, 'BANKID'),
				branchId: value(block, 'BRANCHID'),
				number,
				savings: value(block, 'ACCTTYPE') === 'SAVINGS',
				start: date(value(block, 'DTSTART')),
				balanceCents: amount(value(balance, 'BALAMT')),
				balanceDate: date(value(balance, 'DTASOF')),
				lines: block.split('<STMTTRN>').slice(1).map(line)
			};
		});
	if (!statements.length) {
		throw new Error('Ce fichier n’est pas un relevé bancaire au format OFX.');
	}
	return statements;
}
