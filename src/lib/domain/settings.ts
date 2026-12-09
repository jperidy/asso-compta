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
			{ href: '/reglages/comptes', label: 'Catégories et comptes', about: 'Plan comptable' }
		]
	},
	{
		title: 'Données',
		pages: [
			{ href: '/reglages/sauvegardes', label: 'Sauvegardes', about: 'Copier et restaurer' },
			{ href: '/reglages/import', label: 'Reprise de données', about: 'Fichiers d’un autre outil' },
			{ href: '/reglages/controles', label: 'Contrôles', about: 'Cohérence des écritures' }
		]
	},
	{
		title: 'Application',
		pages: [
			{ href: '/reglages/modules', label: 'Modules', about: 'Parties affichées' },
			{ href: '/reglages/caisse', label: 'Caisse', about: 'Mots qui signalent des espèces' }
		]
	}
];
