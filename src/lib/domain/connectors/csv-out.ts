import { parseCsv } from '../csv';

const cell = (value: string) =>
	/[";\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

export const joinCsv = (rows: string[][]) => rows.map((row) => row.map(cell).join(';')).join('\n');

export function readTable(content: string) {
	const [header = [], ...rows] = parseCsv(content);
	const names = header.map((name) => name.trim());
	const at = (name: string) => {
		const index = names.indexOf(name);
		if (index < 0) throw new Error(`Colonne manquante : ${name}`);
		return index;
	};
	return { names, rows, at };
}
