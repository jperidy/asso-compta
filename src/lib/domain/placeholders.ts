/** Examples shown in empty fields, by field name. Names that mean different things take theirs where they are used */
const byName: Record<string, string> = {
	email: 'prenom.nom@exemple.org',
	smtpFrom: 'compta@exemple.org',
	smtpUser: 'compta@exemple.org',
	smtpHost: 'smtp.exemple.org',
	smtpPort: '587',
	phone: '02 98 00 00 00',
	siret: '12345678900012',
	apeCode: '9499Z',
	extraRegistration: 'Ex. agrément jeunesse et éducation populaire',
	rna: 'Ex. W123456789',
	purpose: 'Ex. Pratique et promotion de la voile',
	zipCode: '29000',
	city: 'Quimper',
	attention: 'Prénom Nom',
	claimantName: 'Prénom Nom',
	userName: 'Prénom Nom',
	organizationName: 'Ex. Association de voile de la baie',
	newContact: 'Nom ou raison sociale',
	newAccountLabel: 'Ex. Entretien des moteurs',
	explanation: 'Ex. Essence et gazole des bateaux',
	keywords: 'essence, gazole, carburant',
	supplierRef: 'Ex. F-2026-0123',
	paymentReference: 'Ex. numéro de chèque ou de virement',
	serialNumber: 'Ex. numéro de coque ou de série',
	location: 'Ex. hangar, local à voiles',
	staffName: 'Ex. Moniteur de voile',
	iban: 'FR76 0000 0000 0000 0000 0000 000',
	subject: 'Ex. Stage de voile, semaine du 12 au 16 juillet',
	patterns: 'commune, subvention',
	pattern: 'Ex. EDF',
	confirmation: 'RESTAURER',
	participants: '12',
	minParticipants: '8',
	quantity: '1',
	count: '1',
	quoteValidityDays: '30',
	paymentDelayDays: '30',
	hoursPerDay: '7',
	billedShare: '50',
	equipmentYears: '5',
	depreciationYears: '5',
	years: '5'
};

const byFormat: Record<string, string> = { decimal: '0,00', signed: '0,00' };

export function placeholderFor(name: string, format?: string, type?: string) {
	if (type === 'password' || type === 'date' || type === 'file') return undefined;
	return byName[name] ?? (format ? byFormat[format] : undefined);
}
