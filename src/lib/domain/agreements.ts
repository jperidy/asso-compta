import { addDays } from './dates';

export const agreementKinds = {
	SUBSIDY: 'Subvention',
	PARTNERSHIP: 'Partenariat',
	PREMISES: 'Mise à disposition de locaux ou de matériel',
	SERVICE: 'Prestation',
	SPONSORSHIP: 'Mécénat ou sponsoring',
	OTHER: 'Autre convention'
} as const;

export type AgreementKindCode = keyof typeof agreementKinds;

export const agreementStates = {
	draft: 'À signer',
	upcoming: 'Pas encore commencée',
	running: 'En cours',
	ended: 'Terminée',
	settled: 'Soldée',
	cancelled: 'Résiliée'
} as const;

export type AgreementState = keyof typeof agreementStates;

export const agreementTones = {
	draft: 'warning',
	upcoming: 'info',
	running: 'good',
	ended: 'neutral',
	settled: 'neutral',
	cancelled: 'bad'
} as const;

interface Dated {
	settledDate?: string;
	signedDate: string;
	startDate: string;
	endDate: string;
	cancelledAt: Date | null;
}

/** Where an agreement stands on a day; dates left empty never end it nor delay it */
export function agreementState(agreement: Dated, now: string): AgreementState {
	if (agreement.cancelledAt) return 'cancelled';
	if (agreement.settledDate) return 'settled';
	if (!agreement.signedDate) return 'draft';
	if (agreement.startDate && now < agreement.startDate) return 'upcoming';
	if (agreement.endDate && now > agreement.endDate) return 'ended';
	return 'running';
}

/** What the bank has received (or paid) under the agreement, whatever the sign of the lines */
export const settledCents = (lines: { amountCents: number }[]) =>
	lines.reduce((sum, line) => sum + Math.abs(line.amountCents), 0);

export interface Reminder {
	text: string;
	date: string;
	late: boolean;
}

/** What needs attention soon: an end to renew, an account to render, a planned payment not yet seen */
export function reminders(
	agreement: Dated & {
		reportDueDate: string;
		reportSentDate?: string;
		amountCents: number;
		instalments: { dueDate: string; amountCents: number }[];
	},
	settled: number,
	now: string,
	horizonDays = 60
): Reminder[] {
	if (agreement.cancelledAt || agreement.settledDate) return [];
	const limit = addDays(now, horizonDays);
	const found: Reminder[] = [];
	const add = (text: string, date: string) => {
		if (date && date <= limit) found.push({ text, date, late: date < now });
	};
	if (agreement.signedDate && agreement.endDate && agreement.endDate >= now) {
		add('Fin de la convention', agreement.endDate);
	}
	if (agreement.reportDueDate && !agreement.reportSentDate)
		add('Compte rendu à remettre', agreement.reportDueDate);
	// Planned payments are cumulative: they are due as long as the total received falls short
	let planned = 0;
	for (const instalment of [...agreement.instalments].sort((a, b) =>
		a.dueDate.localeCompare(b.dueDate)
	)) {
		planned += instalment.amountCents;
		if (settled < planned) add('Versement attendu', instalment.dueDate);
	}
	return found.sort((a, b) => a.date.localeCompare(b.date));
}
