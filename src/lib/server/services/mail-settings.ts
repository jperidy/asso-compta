import { colorProblem } from '#lib/domain/mail-template';
import { db } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';

export interface CommunicationSettings {
	mailBrandColor: string;
	mailAccentColor: string;
	mailSignature: string;
	mailFooter: string;
	mailReplyTo: string;
	mailSiteUrl: string;
	mailTestRequired: boolean;
	mailBatchSeconds: number;
	mailDelayMs: number;
	mailMaxPerHour: number;
	mailMaxPerDay: number;
	mailBreakerPercent: number;
	mailPasswordAbove: number;
	mailLogoWhite: boolean;
	mailFillerWords: string;
}

export const communicationSettings = async (): Promise<CommunicationSettings> => {
	const o = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	return {
		mailBrandColor: o.mailBrandColor,
		mailAccentColor: o.mailAccentColor,
		mailSignature: o.mailSignature,
		mailFooter: o.mailFooter,
		mailReplyTo: o.mailReplyTo,
		mailSiteUrl: o.mailSiteUrl,
		mailTestRequired: o.mailTestRequired,
		mailBatchSeconds: o.mailBatchSeconds,
		mailDelayMs: o.mailDelayMs,
		mailMaxPerHour: o.mailMaxPerHour,
		mailMaxPerDay: o.mailMaxPerDay,
		mailBreakerPercent: o.mailBreakerPercent,
		mailPasswordAbove: o.mailPasswordAbove,
		mailLogoWhite: o.mailLogoWhite,
		mailFillerWords: o.mailFillerWords
	};
};

const within = (value: number, min: number, max: number, label: string) => {
	if (!Number.isInteger(value) || value < min || value > max) {
		throw new BusinessError(`${label} : un nombre entier de ${min} à ${max}.`);
	}
};

export async function saveCommunicationSettings(input: CommunicationSettings) {
	const problem = colorProblem(input.mailBrandColor, 'La couleur principale');
	if (problem) throw new BusinessError(problem);
	if (!/^#[0-9a-f]{6}$/i.test(input.mailAccentColor))
		throw new BusinessError('La couleur d’accent s’écrit #rrggbb.');
	if (input.mailReplyTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.mailReplyTo)) {
		throw new BusinessError('L’adresse de réponse n’est pas valide.');
	}
	if (input.mailSiteUrl && !/^https?:\/\/\S+$/.test(input.mailSiteUrl)) {
		throw new BusinessError('L’adresse du site commence par https://.');
	}
	within(input.mailBatchSeconds, 5, 240, 'Durée d’un lot (secondes)');
	within(input.mailDelayMs, 0, 60_000, 'Pause entre deux messages (millisecondes)');
	within(input.mailMaxPerHour, 1, 100_000, 'Plafond par heure');
	within(input.mailMaxPerDay, 1, 1_000_000, 'Plafond par jour');
	within(input.mailBreakerPercent, 0, 100, 'Seuil du disjoncteur (%)');
	within(input.mailPasswordAbove, 0, 100000, 'Seuil du mot de passe');
	await db().$transaction(async (tx) => {
		await tx.organization.update({ where: { id: 1 }, data: input });
		await recordActivity(tx, {
			action: 'Réglages de communication modifiés',
			entityType: 'Organization',
			entityId: 1
		});
	});
}
