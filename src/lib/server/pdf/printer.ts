import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

// pdfmake only ships a CommonJS singleton, loaded here with its bundled fonts
export function printer() {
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
