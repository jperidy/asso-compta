import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { BusinessError } from './errors';

const magic = Buffer.from('ASSOBK1');
export function encrypt(content: Uint8Array, secret: string) {
	const salt = randomBytes(16);
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', scryptSync(secret, salt, 32), iv);
	const body = Buffer.concat([cipher.update(content), cipher.final()]);
	return Buffer.concat([magic, salt, iv, cipher.getAuthTag(), body]);
}

export function decrypt(content: Buffer, secret: string) {
	if (!content.subarray(0, magic.length).equals(magic)) {
		throw new BusinessError('Ce fichier n’est pas une sauvegarde.');
	}
	const salt = content.subarray(7, 23);
	const decipher = createDecipheriv(
		'aes-256-gcm',
		scryptSync(secret, salt, 32),
		content.subarray(23, 35)
	);
	decipher.setAuthTag(content.subarray(35, 51));
	try {
		return Buffer.concat([decipher.update(content.subarray(51)), decipher.final()]);
	} catch {
		throw new BusinessError('Sauvegarde illisible : mauvaise clé ou fichier abîmé.');
	}
}
