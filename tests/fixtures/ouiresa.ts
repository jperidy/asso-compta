const orderHeader = [
	'Référence commande',
	'Date de commande',
	'Société',
	'Nom du client',
	'Prénom du client',
	'Email du client',
	'Nom du produit',
	'Quantité du produit',
	'Type du produit',
	'Code comptable du produit',
	'Date de début du produit',
	'Date de fin du produit',
	'Prix du produit TTC unitaire',
	'Prix total de la commande TTC',
	'Reste à payer de la commande'
].join(';');

export const ouiresaOrders = [
	orderHeader,
	'C-1;2027-01-28 11:43:28;;MARTIN;ALICE;alice@example.org;Stage ete;1;stage;70615000;2027-07-05T07:00:00Z;2027-07-09T10:00:00Z;160,00;175,00;0,00',
	'C-1;2027-01-28 11:43:28;;MARTIN;ALICE;alice@example.org;Carte membre;1;cotisation;70670000\t;;;15,00;175,00;0,00',
	'C-2;2027-02-02 09:00:00;Ecole du port;DURAND;BOB;;Voile scolaire;2;produit_groupe;70620000;;;30,50;61,00;21,00'
].join('\r\n');

export const ouiresaDetailsHeader =
	'N° Facture;N° Commande;Date facture;Produits;Compte;Libellé;Total TTC;Total TVA';

export const ouiresaDetails = [
	ouiresaDetailsHeader,
	'F-1;C-1;28/01/2027;Stage ete;70615000;Stage ete;160,00;0,00',
	'F-1;C-1;28/01/2027;Carte membre;70670000\t;Carte membre;15,00;0,00',
	'F-2;C-2;02/02/2027;Voile scolaire;70620000;Voile scolaire;61,00;0,00',
	';;;;TOTAUX;;236,00;0,00'
].join('\r\n');

export const ouiresaPayments = [
	'Date de règlement;Client;Facture;Commande;Produits;Informations complémentaires;Chèque;Espèce;Chèque vacances;Chèque vacances Connect;Compte client;CB au comptoir;Virement bancaire ;CB en ligne;Vente partenaire;Autre',
	'28/01/2027 11:53;ALICE MARTIN;F-1;C-1;Stage;;;;;;;100,00;;75,00;;',
	'02/02/2027 09:10;ECOLE;F-2;C-2;Voile;;;;;;;;40,00;;;',
	'Total;215,00;;;;;;;;;;100,00;40,00;75,00;;'
].join('\r\n');
