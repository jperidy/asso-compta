const escape = (value: string | number) => {
	const text = String(value);
	// A spreadsheet runs what starts like a formula; a plain negative amount is only a number
	const number = /^-\d+([.,]\d+)?$/.test(text);
	const safe =
		typeof value === 'string' && !number && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
	return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

export function parseCsv(content: string, separator = ';') {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = '';
	let quoted = false;
	const text = content.replace(/^\uFEFF/, '');
	for (let i = 0; i < text.length; i++) {
		const char = text[i]!;
		if (quoted) {
			if (char !== '"') cell += char;
			else if (text[i + 1] === '"') cell += text[++i];
			else quoted = false;
		} else if (char === '"' && !cell) quoted = true;
		else if (char === separator) {
			row.push(cell);
			cell = '';
		} else if (char === '\n') {
			rows.push([...row, cell]);
			row = [];
			cell = '';
		} else if (char !== '\r') cell += char;
	}
	if (cell || row.length) rows.push([...row, cell]);
	return rows.filter((cells) => cells.some((value) => value.trim()));
}

export function parseCsvRecords<const Column extends string>(content: string, columns: Column[]) {
	const [header = [], ...rows] = parseCsv(content);
	const names = header.map((name) => name.trim());
	const missing = columns.filter((column) => !names.includes(column));
	if (missing.length) throw new Error(`Colonnes manquantes : ${missing.join(', ')}`);
	return rows.map(
		(cells) =>
			Object.fromEntries(
				columns.map((column) => [column, (cells[names.indexOf(column)] ?? '').trim()])
			) as Record<Column, string>
	);
}

export function decodeText(bytes: Uint8Array) {
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		return new TextDecoder('windows-1252').decode(bytes);
	}
}

export const toCsv = (header: string[], rows: (string | number)[][]) =>
	// The byte order mark makes spreadsheet software read the file as UTF-8
	'﻿' + [header, ...rows].map((row) => row.map(escape).join(';')).join('\r\n') + '\r\n';
