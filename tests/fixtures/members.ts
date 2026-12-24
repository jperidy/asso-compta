export const clientsCsv = [
	'Type;Type pers. morale;Raison sociale;N° Siret;N° TVA;N° passeport voile;Référence compta;Personne référente;Civilité;Nom;Prénom;Date de naissance;Email;Mobile;Téléphone;Adresse 1;Adresse 2;Code postal;Ville;Pays;Partenaire;Ecole;Note',
	'Personne physique;;;;;;;;Mme;MARTIN;Alice;1980-05-01;famille@exemple.test;0600000001;;1 rue du Port;;29680;Roscoff;France;;;',
	'Personne physique;;;;;PV-1;;;M.;MARTIN;Bob;1978-02-11;famille@exemple.test;;;1 rue du Port;;29680;Roscoff;France;;;',
	'Personne physique;;;;;;;;;MARTIN;Noa;2012-07-20;;;;1 rue du Port;;29680;Roscoff;France;;;',
	'Personne physique;;;;;;;;;DURAND;Chloé;1990-01-01;test@exemple.test;;;;;;;;;;',
	'Personne physique;;;;;;;;;LEON;Sam;;sam@exemple.test;;;;;;;;;;',
	'Personne morale;École;Ecole du Port;;;;;Mme Directrice;;;;;ecole@exemple.test;;;;;;;;;;',
	';;;;;;;;;;;;;;;;;;;;;;'
].join('\r\n');

export const titlesCsv = [
	'Date;Nom;Email;Tel;Date naissance;Année;Type;Titre;Numéro;Montant;Adresse;Code postal;Ville;Payeur;Ref commande;Ref factures',
	'12/01/2026 10:00;MARTIN Alice;famille@exemple.test;;01/05/1980;2026;Cotisation club;Carte membre annuelle 2026;T-1;30,00;;;;MARTIN Alice;C-1;F-1',
	'12/01/2026 10:00;Bob MARTIN;famille@exemple.test;;11/02/1978;2026;Cotisation club;Carte membre annuelle 2026;T-2;15,00;;;;MARTIN Alice;C-1;F-1',
	'12/01/2026 10:00;MARTIN Noa;famille@exemple.test;;20/07/2012;2026;Licence Club FFVoile Jeune;Licence FFV - 18 ans;T-3;20,00;;;;MARTIN Alice;C-1;F-1',
	'03/06/2026 10:00;DURAND Chloé;test@exemple.test;;01/01/1990;2026;Cotisation club;Carte membre estival 2026;T-4;10,00;;;;DURAND Chloé;C-2;F-2',
	'03/06/2026 10:00;INCONNUE Zoé;zoe@exemple.test;;03/03/1999;2026;Cotisation club;Carte membre estival 2026;T-5;10,00;;;;INCONNUE Zoé;C-3;F-3',
	'03/06/2026 10:00;DURAND Chloé;test@exemple.test;;01/01/1990;2026;Soutien;Don de soutien;T-6;10,00;;;;DURAND Chloé;C-2;F-2',
	';Total;;;;;;;;;;;;;;'
].join('\r\n');

export const ordersCsv = [
	"Référence commande;Date de commande;Provenance de la commande;Société;Civilité du client;Nom du client;Prénom du client;Date de naissance du client;Âge du client;Email du client;Téléphone (1) du client;Téléphone (2) du client;Adresse du client;Code postal du client;Ville du client;Pays du client;Note client;Code comptable du client;Nom du produit;Quantité du produit;Type du produit;Catégorie du produit;Support du produit;Type d'offre du produit;Promotions;Code comptable du produit;Code analytique du produit;Date de début du produit;Date de fin du produit;Civilité du participant;Nom du participant;Prénom du participant;Date de naissance du participant;Âge du participant;Email du participant;Téléphone (1) du participant;Téléphone (2) du participant;Adresse du participant;Code postal du participant;Ville du participant;Pays du participant;Note du participant",
	'C-10;2026-07-04 10:00:00;;;;LEON;Sam;;;sam@exemple.test;;;;;;;;;Location kayak;1;location;;;;;;;2026-07-05T07:00:00Z;;;;;;;;;;;;;;',
	'C-11;2026-07-06 10:00:00;;;;MARTIN;Alice;1980-05-01;;famille@exemple.test;;;;;;;;;Stage optimist;1;stage;;;;;;;2026-07-07T07:00:00Z;;;MARTIN;Noa;2012-07-20;;;;;;;;;',
	'C-12;2026-07-06 10:00:00;;;;MARTIN;Alice;1980-05-01;;famille@exemple.test;;;;;;;;;Carte membre;1;cotisation;;;;;;;;;;;;;;;;;;;;;',
	'C-13;2025-08-01 10:00:00;;;;PETIT;Lou;1995-09-09;;lou@exemple.test;;;;;;;;;Sortie collective;1;sortie;;;;;;;2025-08-02T07:00:00Z;;;;;;;;;;;;;;'
].join('\r\n');
