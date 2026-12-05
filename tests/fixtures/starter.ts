/** Invented starter files */
export const starterCsv = {
	lines:
		'Poste;Groupe;Rôle;Prévision\nVentes;Produits;Chiffre d’affaires;Rejeu N-1\n' +
		'Amortissements;Comptes;Dotations aux amortissements;Budget\n',
	history: [
		'Compte;Date;Date opération;Montant;Libellé;Poste',
		'00000000001;2026-02-01;2026-02-01;200,00;REMISE CB 0;Ventes',
		'00000000001;2026-06-01;2026-06-01;500,00;REMISE CB 0;Ventes',
		'00000000001;2027-02-01;2027-02-01;0,00;REGUL;',
		// Already in the bank statement
		'00000000001;2027-03-11;2027-03-10;300,00;REMISE CB 1;Ventes'
	].join('\n'),
	rules: 'Texte;Poste;Nature;Montant minimum\nREMISE CB;Ventes;Prestations de services;\n',
	budgets:
		'Année;Poste;Montant;Réalisé\n2027;Ventes;1000,00;\n' +
		'2027;Amortissements;-120,00;\n2026;Amortissements;;-100,00\n',
	investments:
		'Famille;Désignation;Nature;Année;Trimestre;Quantité;Prix unitaire;Financement;Durée;Priorité;Validé\n' +
		'Flotte;Bateau;Investissement;2027;T2;2;1500,00;Emprunt;5;1;Oui\n'
};
