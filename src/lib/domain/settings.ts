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
			{ href: '/reglages/email', label: 'E-mail', about: 'Envoi des invitations' }
		]
	},
	{
		title: 'Facturation et comptes',
		pages: [
			{ href: '/reglages/documents', label: 'Devis et factures', about: 'Mentions, numérotation' },
			{ href: '/reglages/prix', label: 'Contrôle du prix', about: 'Coûts et marge' },
			{ href: '/reglages/comptes', label: 'Catégories et comptes', about: 'Plan comptable' },
			{ href: '/reglages/axe', label: 'Axe d’analyse', about: 'Activités, projets, sites' }
		]
	},
	{
		title: 'Données',
		pages: [
			{ href: '/reglages/sauvegardes', label: 'Sauvegardes', about: 'Copier et restaurer' },
			{ href: '/reglages/import', label: 'Reprise de données', about: 'Fichiers d’un autre outil' },
			{
				href: '/reglages/archives',
				label: 'Archives',
				about: 'Copier les années passées'
			},
			{ href: '/reglages/controles', label: 'Contrôles', about: 'Cohérence des écritures' },
			{
				href: '/reglages/ouverture',
				label: 'Soldes d’ouverture',
				about: 'Point de départ des comptes'
			},
			{ href: '/reglages/verrouillage', label: 'Verrouillage', about: 'Figer les mois contrôlés' }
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
			{ href: '/reglages/caisse', label: 'Caisse', about: 'Mots qui signalent des espèces' }
		]
	}
];
