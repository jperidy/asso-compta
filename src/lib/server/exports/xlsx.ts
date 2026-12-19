import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

/** How a row is shown: the colour says what changed, so that a reader sees it before reading */
export type Tone = 'plain' | 'added' | 'removed' | 'check';

export type Cell = string | number | null;

export interface Sheet {
	name: string;
	header: string[];
	/** Width of each column, in characters */
	widths?: number[];
	/** Numbers shown with two decimals; the others are whole numbers or text */
	money?: number[];
	rows: { tone?: Tone; cells: Cell[] }[];
}

// Control characters are not allowed in XML
const printable = (value: string) =>
	[...value]
		.filter((char) => char >= ' ' || char === '\t' || char === '\n' || char === '\r')
		.join('');

const escape = (value: string) =>
	printable(value)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

const fills: Record<Tone, string | null> = {
	plain: null,
	added: 'FFD9F2D9',
	removed: 'FFF8D0D0',
	check: 'FFFFF0C2'
};
const tones = Object.keys(fills) as Tone[];

/** 0: header; then for each tone a text style and a money style */
const style = (tone: Tone, money: boolean) => 1 + tones.indexOf(tone) * 2 + (money ? 1 : 0);

const styles = () => {
	const fillXml = tones
		.map((tone) =>
			fills[tone]
				? `<fill><patternFill patternType="solid"><fgColor rgb="${fills[tone]}"/><bgColor indexed="64"/></patternFill></fill>`
				: null
		)
		.filter(Boolean);
	// fills 0 and 1 are reserved by the format: ours start at 2
	const fillIndex = (tone: Tone) =>
		fills[tone] ? 2 + tones.filter((each) => fills[each]).indexOf(tone) : 0;
	const xf = (tone: Tone, money: boolean) =>
		`<xf numFmtId="${money ? 4 : 0}" fontId="0" fillId="${fillIndex(tone)}" borderId="0" applyNumberFormat="1" applyFill="1"><alignment vertical="top" wrapText="${money ? 0 : 1}"/></xf>`;
	return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="${2 + fillXml.length + 1}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fillXml.join('')}<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${1 + tones.length * 2}"><xf numFmtId="0" fontId="1" fillId="${2 + fillXml.length}" borderId="0" applyFont="1" applyFill="1"><alignment vertical="top" wrapText="1"/></xf>${tones.flatMap((tone) => [xf(tone, false), xf(tone, true)]).join('')}</cellXfs></styleSheet>`;
};

const column = (index: number) => {
	let name = '';
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
		name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
	}
	return name;
};

function sheetXml(sheet: Sheet) {
	const money = new Set(sheet.money ?? []);
	const cell = (value: Cell, ref: string, styleIndex: number) => {
		if (value === null || value === '') return `<c r="${ref}" s="${styleIndex}"/>`;
		if (typeof value === 'number') return `<c r="${ref}" s="${styleIndex}"><v>${value}</v></c>`;
		return `<c r="${ref}" s="${styleIndex}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
	};
	const header = `<row r="1">${sheet.header.map((title, index) => cell(title, `${column(index)}1`, 0)).join('')}</row>`;
	const body = sheet.rows
		.map((row, at) => {
			const number = at + 2;
			return `<row r="${number}">${row.cells
				.map((value, index) =>
					cell(value, `${column(index)}${number}`, style(row.tone ?? 'plain', money.has(index)))
				)
				.join('')}</row>`;
		})
		.join('');
	const widths = (sheet.widths ?? [])
		.map(
			(width, index) =>
				`<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`
		)
		.join('');
	const last = `${column(Math.max(0, sheet.header.length - 1))}${sheet.rows.length + 1}`;
	return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${widths ? `<cols>${widths}</cols>` : ''}<sheetData>${header}${body}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`;
}

/** A workbook with the sheets given: plain Open XML, which Excel and LibreOffice both open */
export function writeWorkbook(sheets: Sheet[]) {
	const names = sheets.map((sheet) => escape(sheet.name.slice(0, 31)));
	const files: Record<string, Uint8Array> = {
		'[Content_Types].xml': strToU8(
			`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`
		),
		'_rels/.rels': strToU8(
			'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
		),
		'xl/workbook.xml': strToU8(
			`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((name, index) => `<sheet name="${name}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}</sheets></workbook>`
		),
		'xl/_rels/workbook.xml.rels': strToU8(
			`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
		),
		'xl/styles.xml': strToU8(styles())
	};
	sheets.forEach((sheet, index) => {
		files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(sheetXml(sheet));
	});
	return zipSync(files);
}

const unescape = (value: string) =>
	value
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
		.replace(/&amp;/g, '&');

const texts = (xml: string) =>
	[...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((found) => unescape(found[1]!)).join('');

const columnIndex = (ref: string) =>
	[...ref.replace(/\d+$/, '')].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

/** The first sheet of a workbook as rows of text, the holes kept: the column of a cell is its position */
export function readWorkbook(bytes: Uint8Array, sheet = 0): string[][] {
	let parts: Record<string, Uint8Array>;
	try {
		parts = unzipSync(bytes, {
			filter: (file) => /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(file.name)
		});
	} catch {
		throw new Error('Ce fichier n’est pas un classeur Excel (.xlsx) lisible.');
	}
	const sheetName = Object.keys(parts)
		.filter((name) => name.startsWith('xl/worksheets/'))
		.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[sheet];
	if (!sheetName) throw new Error('Ce classeur ne contient aucune feuille.');
	const shared = parts['xl/sharedStrings.xml']
		? [...strFromU8(parts['xl/sharedStrings.xml']).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((found) =>
				texts(found[1]!)
			)
		: [];
	const rows: string[][] = [];
	for (const row of strFromU8(parts[sheetName]!).matchAll(
		/<row\b[^>]*?\br="(\d+)"[^>]*>([\s\S]*?)<\/row>/g
	)) {
		const cells: string[] = [];
		for (const cell of row[2]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
			const ref = /\br="([A-Z]+\d+)"/.exec(cell[1]!)?.[1];
			if (!ref || cell[2] === undefined) continue;
			const type = /\bt="(\w+)"/.exec(cell[1]!)?.[1];
			const raw = /<v>([\s\S]*?)<\/v>/.exec(cell[2])?.[1];
			const value =
				type === 's'
					? (shared[Number(raw)] ?? '')
					: type === 'inlineStr'
						? texts(cell[2])
						: unescape(raw ?? '');
			cells[columnIndex(ref)] = value;
		}
		rows[Number(row[1]) - 1] = Array.from(cells, (value) => value ?? '');
	}
	return Array.from(rows, (row) => row ?? []);
}
