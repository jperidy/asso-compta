import type { AddressQuality } from './mail-address';

type Tone = 'neutral' | 'good' | 'warning' | 'bad' | 'info';

export const campaignStates: Record<string, { label: string; tone: Tone }> = {
	DRAFT: { label: 'Brouillon', tone: 'neutral' },
	SENDING: { label: 'En cours d’envoi', tone: 'info' },
	PAUSED: { label: 'Suspendu', tone: 'warning' },
	SENT: { label: 'Envoyé', tone: 'good' },
	CANCELLED: { label: 'Annulé', tone: 'bad' }
};

export const campaignState = (state: string) =>
	campaignStates[state] ?? { label: state, tone: 'neutral' as Tone };

export const qualityBadge = (
	quality: AddressQuality,
	flags: { held: boolean; unsubscribed: boolean; error: boolean; confirmed: boolean }
): { label: string; tone: Tone } => {
	if (flags.unsubscribed) return { label: 'Désinscrite', tone: 'warning' };
	if (flags.error) return { label: 'En erreur', tone: 'bad' };
	if (flags.held) return { label: 'À vérifier', tone: 'warning' };
	if (quality === 'INVALID') return { label: 'Invalide', tone: 'bad' };
	if (quality === 'SUSPECT' && !flags.confirmed) return { label: 'Douteuse', tone: 'warning' };
	if (quality === 'VALID') return { label: 'Déjà reçue', tone: 'good' };
	return { label: 'Non éprouvée', tone: 'neutral' };
};

export const recipientStates: Record<string, string> = {
	PENDING: 'En attente',
	SENDING: 'En cours',
	SENT: 'Envoyé',
	FAILED: 'Refusé',
	SKIPPED: 'Non envoyé'
};
