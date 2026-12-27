export interface AppModule {
	id: string;
	label: string;
	description: string;
	/** Pages that belong to the module */
	paths: string[];
}

/** Optional parts: everything else is the core (expenses, sales, contacts, accounting, settings) */
export const modules: AppModule[] = [
	{
		id: 'banque',
		label: 'Banque',
		description: 'Relevés, rapprochement, règles de classement et rapprochement des encaissements.',
		paths: ['/banque']
	},
	{
		id: 'budget',
		label: 'Budget',
		description: 'Budget de trésorerie, synthèse, financeurs et plan d’investissement.',
		paths: ['/budget']
	},
	{
		id: 'inventaire',
		label: 'Inventaire',
		description: 'Fiches du matériel, journal des réparations, immobilisations et amortissements.',
		paths: ['/inventaire']
	},
	{
		id: 'conventions',
		label: 'Conventions',
		description:
			'Subventions, partenariats et autres conventions : documents, dates, montants, versements reçus.',
		paths: ['/conventions']
	},
	{
		id: 'emprunts',
		label: 'Emprunts',
		description: 'Tableaux d’amortissement, capital restant dû et intérêts courus en fin d’année.',
		paths: ['/emprunts']
	},
	{
		id: 'ventes-externes',
		label: 'Ventes d’un outil externe',
		description: 'Reprise des commandes et paiements d’un outil de billetterie ou de réservation.',
		paths: ['/ventes/import']
	},
	{
		id: 'temps',
		label: 'Temps de travail',
		description:
			'Planning annuel de l’équipe, saisie des heures et des congés, contrôles de la convention du sport.',
		paths: ['/temps', '/mes-heures']
	},
	{
		id: 'actions',
		label: 'Actions et événements',
		description:
			'Actions confiées à l’équipe et aux bénévoles, préparation des événements, agendas, résumé de la semaine.',
		paths: ['/actions']
	},
	{
		id: 'comptoir',
		label: 'Caisse enregistreuse',
		description:
			'Vendre au comptoir (buvette, boissons, glaces) : une facture numérotée par vente.',
		paths: ['/comptoir']
	},
	{
		id: 'communication',
		label: 'Communication par e-mail',
		description:
			'Messages groupés, listes de diffusion, audiences, adresses à surveiller, désinscription.',
		paths: ['/communication']
	},
	{
		id: 'regularisations',
		label: 'Régularisations de clôture',
		description: 'Produits constatés d’avance et bons cadeaux non utilisés.',
		paths: ['/exports/regularisations']
	}
];

export const parseDisabled = (value: string) =>
	value
		.split(',')
		.map((id) => id.trim())
		.filter((id) => modules.some((module) => module.id === id));

export const serializeDisabled = (ids: string[]) =>
	modules
		.filter((module) => ids.includes(module.id))
		.map((module) => module.id)
		.join(',');

export function moduleOf(path: string) {
	return modules.find((module) =>
		module.paths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
	);
}

export const isEnabled = (path: string, disabled: string[]) => {
	const module = moduleOf(path);
	return !module || !disabled.includes(module.id);
};
