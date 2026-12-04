import { readConfig } from './config';
import { decrypt, encrypt } from './crypto';
import { BusinessError } from './errors';

export function passphrase() {
	const value = readConfig().backupPassphrase;
	if (value.length < 16) {
		throw new BusinessError(
			'Définissez BACKUP_PASSPHRASE (16 caractères au moins) pour chiffrer les sauvegardes et les mots de passe enregistrés.'
		);
	}
	return value;
}

export const seal = (value: string) => encrypt(Buffer.from(value), passphrase()).toString('base64');

export const unseal = (value: string) =>
	decrypt(Buffer.from(value, 'base64'), passphrase()).toString();
