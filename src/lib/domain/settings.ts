export const settingsGroups = [
	{
		title: 'Association',
		pages: [
			{ href: '/reglages/association', label: 'Identité et logo', about: 'Nom, adresse, SIRET' },
			{
				href: '/reglages/utilisateurs',
				label: 'Utilisateurs',
				about: 'Inviter, donner des droits'
			},
			{ href: '/reglages/email', label: 'E-mail', about: 'Envoi des invitations' },
			{
				href: '/reglages/communication',
				label: 'Communication',
				about: 'Couleurs, signature, cadence des envois'
			}
		]
	},
	{
		title: 'Facturation et comptes',
		pages: [
			{ href: '/reglages/documents', label: 'Devis et factures', about: 'Mentions, numérotation' },
			{ href: '/reglages/prix', label: 'Prix de revient', about: 'Coûts et marge des devis' },
			{ href: '/reglages/comptes', label: 'Catégories et comptes', about: 'Plan comptable' },
			{ href: '/reglages/axe', label: 'Axe d’analyse', about: 'Activités, projets, sites' }
		]
	},
	{
		title: 'Démarrer et reprendre',
		pages: [
			{
				href: '/reglages/demarrer',
				label: 'Démarrer ou reprendre l’existant',
				about: 'Les imports à faire une fois, dans l’ordre'
			},
			{
				href: '/reglages/import',
				label: 'Reprise des fichiers de l’ancien outil',
				about: 'Fichiers d’un autre outil'
			},
			{
				href: '/reglages/ouverture',
				label: 'Soldes d’ouverture',
				about: 'Point de départ des comptes'
			}
		]
	},
	{
		title: 'Fin de période',
		pages: [
			{
				href: '/reglages/controles',
				label: 'Cohérence des écritures',
				about: 'Écritures équilibrées, paiements, numérotation'
			},
			{ href: '/reglages/verrouillage', label: 'Verrouillage', about: 'Figer les mois contrôlés' },
			{
				href: '/reglages/archives',
				label: 'Copie des années passées',
				about: 'Les mettre à l’écart dans les archives'
			}
		]
	},
	{
		title: 'Données',
		pages: [
			{ href: '/reglages/sauvegardes', label: 'Sauvegardes', about: 'Copier et restaurer' },
			{ href: '/reglages/mise-a-jour', label: 'Mise à jour', about: 'Version de l’application' }
		]
	},
	{
		title: 'Application',
		pages: [
			{ href: '/reglages/modules', label: 'Modules', about: 'Parties affichées' },
			{
				href: '/reglages/rappels',
				label: 'Rappels du soir',
				about: 'Notifications du temps de travail'
			},
			{
				href: '/reglages/vacances',
				label: 'Vacances scolaires',
				about: 'Dates des zones A, B et C dans les agendas'
			},
			{
				href: '/reglages/caisse',
				label: 'Détection des espèces',
				about: 'Mots qui signalent des espèces'
			}
		]
	}
];
