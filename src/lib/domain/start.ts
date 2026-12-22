export interface StartStep {
	id: string;
	label: string;
	about: string;
	href: string;
	/** Absent when the application cannot tell whether it was done */
	done?: boolean;
	detail?: string;
}

export interface StartFacts {
	openingPosted: boolean;
	pastYears: number;
	equipment: number;
}

/** The one-off imports to start from what already exists, in the order to do them */
export function startSteps(facts: StartFacts): StartStep[] {
	return [
		{
			id: 'opening',
			label: 'Soldes d’ouverture',
			about:
				'Le dernier bilan, compte par compte : le point de départ de la banque, de la caisse et des dettes.',
			href: '/reglages/ouverture',
			done: facts.openingPosted,
			detail: facts.openingPosted ? 'Saisis.' : 'Pas encore saisis.'
		},
		{
			id: 'files',
			label: 'Reprise des fichiers de l’ancien outil',
			about: 'Les fichiers d’un autre outil de gestion : dépenses, ventes, tableur.',
			href: '/reglages/import'
		},
		{
			id: 'past',
			label: 'Années passées du budget',
			about:
				'Le fichier des écritures (FEC) de chaque année, pour comparer le budget aux années précédentes.',
			href: '/budget/historique',
			done: facts.pastYears > 0,
			detail: facts.pastYears
				? `${facts.pastYears} année${facts.pastYears > 1 ? 's' : ''} reprise${facts.pastYears > 1 ? 's' : ''}.`
				: 'Aucune année reprise.'
		},
		{
			id: 'equipment',
			label: 'Matériel déjà possédé',
			about: 'La liste du matériel, importée d’un tableur.',
			href: '/inventaire/import',
			done: facts.equipment > 0,
			detail: facts.equipment
				? `${facts.equipment} fiche${facts.equipment > 1 ? 's' : ''}.`
				: 'Aucune fiche.'
		},
		{
			id: 'values',
			label: 'Valeurs du matériel, rapprochées du cabinet',
			about:
				'Les valeurs d’achat et d’amortissement du matériel, comparées aux immobilisations du cabinet.',
			href: '/inventaire/valeurs/rapprochement'
		}
	];
}
