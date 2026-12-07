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

export const ouiresaInvoices = [
	'N° Facture;Date paiement;N° Commande;Client;Email;Lieux;Produits;CB au comptoir;Chq;Esp.;ANCV;eANCV;Compte client;Virement bancaire ;Banque;N° Chèque;Notes',
	'"F-1";"28/01/2027 - 11:53";"C-1";"ALICE MARTIN";"alice@example.org";"CNR";"Stage";175,00;;;;;;;;;',
	'"F-2";"02/02/2027 - 09:10";"C-2";"ECOLE";"";"CNR";"Voile";;;;;;;;;;',
	'Total;"175,00";;;;;;175,00;;;;;;;;;'
].join('\r\n');

export const ouiresaPayments = [
	'Date de règlement;Client;Facture;Commande;Produits;Informations complémentaires;Chèque;Espèce;Chèque vacances;Chèque vacances Connect;Compte client;CB au comptoir;Virement bancaire ;CB en ligne;Vente partenaire;Autre',
	'28/01/2027 11:53;ALICE MARTIN;F-1;C-1;Stage;;;;;;;100,00;;75,00;;',
	'02/02/2027 09:10;ECOLE;F-2;C-2;Voile;;;;;;;;40,00;;;',
	'Total;215,00;;;;;;;;;;100,00;40,00;75,00;;'
].join('\r\n');

export const ouiresaJournal = [
	'Date;Journal;N° de compte;Libellé;Piéce référente;N° Facture;Montant;Sens;Date piéce référente;Code analytique',
	'28/01/2027;VT;70615000;MARTIN ALICE;F-1;F-1;160.00;C;28/01/2027;',
	'28/01/2027;VT;70670000;MARTIN ALICE;F-1;F-1;15.00;C;28/01/2027;',
	'28/01/2027;VT;411OR1;MARTIN ALICE;F-1;F-1;175.00;D;28/01/2027;',
	'02/02/2027;VT;70620000;ECOLE DU PORT;F-2;F-2;61.00;C;02/02/2027;',
	'02/02/2027;VT;411OR2;ECOLE DU PORT;F-2;F-2;61.00;D;02/02/2027;'
].join('\r\n');
