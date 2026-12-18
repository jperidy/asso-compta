import qrcode from 'qrcode-generator';

/** A QR code as the path of one SVG shape, and the number of modules on its side */
export function qrPath(text: string) {
	const code = qrcode(0, 'M');
	code.addData(text, 'Byte');
	code.make();
	const size = code.getModuleCount();
	let path = '';
	for (let row = 0; row < size; row++) {
		for (let column = 0; column < size; column++) {
			if (code.isDark(row, column)) path += `M${column} ${row}h1v1h-1z`;
		}
	}
	return { path, size };
}
