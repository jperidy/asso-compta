type Seed = [
	label: string,
	accountCode: string,
	topic: string,
	keywords: string,
	explanation: string
];

export const expenseCategories: Seed[] = [
	[
		'Carburant',
		'6061',
		'equipment',
		'essence,gazole,gasoil,carburant,plein,station',
		'Essence et gazole des bateaux et des véhicules.'
	],
	[
		'Eau et énergie',
		'6061',
		'premises',
		'electricite,edf,gaz,eau,energie',
		'Factures d’eau, d’électricité et de gaz.'
	],
	[
		'Petit équipement et entretien',
		'6063',
		'equipment',
		'outil,quincaillerie,cordage,peinture,visserie,produit',
		'Outils, pièces et produits d’entretien consommés rapidement.'
	],
	[
		'Fournitures administratives',
		'6064',
		'equipment',
		'papier,cartouche,encre,bureau,stylo,classeur',
		'Papeterie et consommables de bureau.'
	],
	[
		'Autres fournitures',
		'6068',
		'equipment',
		'fourniture,divers',
		'Fournitures qui n’entrent dans aucune autre catégorie.'
	],
	[
		'Achats pour revente',
		'607',
		'resale',
		'buvette,boutique,revente,boisson,textile',
		'Produits achetés pour être revendus.'
	],
	[
		'Sous-traitance',
		'611',
		'service',
		'prestataire,intervenant,sous-traitant,animation',
		'Prestation confiée à une entreprise extérieure.'
	],
	[
		'Locations immobilières',
		'6132',
		'premises',
		'loyer,local,port,mouillage,place,hangar',
		'Loyers de locaux et places de port.'
	],
	[
		'Locations de matériel',
		'6135',
		'service',
		'location,leasing,loue',
		'Location de véhicules, machines ou matériel.'
	],
	[
		'Entretien et réparation',
		'6155',
		'service',
		'reparation,entretien,garage,moteur,revision,carenage',
		'Réparations faites par un professionnel.'
	],
	[
		'Maintenance',
		'6156',
		'service',
		'maintenance,contrat,verification,extincteur',
		'Contrats de maintenance et vérifications périodiques.'
	],
	['Assurances', '616', 'premises', 'assurance,prime,assureur', 'Primes d’assurance.'],
	[
		'Cabinet comptable et honoraires',
		'6226',
		'service',
		'comptable,honoraires,avocat,expert,audit',
		'Expert-comptable, avocat, conseil.'
	],
	[
		'Commissions sur ventes',
		'6222',
		'fees',
		'commission,reservation,intermediaire',
		'Commissions prélevées sur les ventes.'
	],
	[
		'Logiciels et abonnements',
		'6511',
		'service',
		'logiciel,abonnement,licence logicielle,saas,application',
		'Abonnements et licences de logiciels.'
	],
	[
		'Publicité et communication',
		'6231',
		'service',
		'publicite,annonce,flyer,impression,communication,affiche',
		'Annonces, impressions et communication.'
	],
	[
		'Déplacements',
		'6251',
		'travel',
		'train,peage,hotel,kilometre,parking,billet',
		'Transports, péages, hébergement.'
	],
	[
		'Réceptions et repas',
		'6257',
		'travel',
		'repas,restaurant,traiteur,pot,reception,courses',
		'Repas, pots et réceptions.'
	],
	[
		'Téléphone, internet et courrier',
		'626',
		'service',
		'telephone,internet,mobile,timbre,poste,postal,postaux,box,hebergement web',
		'Télécommunications et frais postaux.'
	],
	[
		'Frais bancaires',
		'627',
		'fees',
		'banque,frais bancaires,tpe,terminal',
		'Frais de tenue de compte et de paiement.'
	],
	[
		'Cotisations et licences',
		'6281',
		'fees',
		'cotisation,adhesion,licence,federation,passeport',
		'Cotisations à des organismes et licences sportives.'
	],
	[
		'Documentation et colloques',
		'6181',
		'people',
		'livre,revue,documentation,seminaire,colloque',
		'Livres, revues et conférences.'
	],
	['Impôts et taxes', '635', 'fees', 'taxe,impot,carte grise,redevance', 'Taxes et droits divers.'],
	[
		'Formation professionnelle',
		'6333',
		'people',
		'formation,afdas,opco',
		'Contributions et frais de formation.'
	],
	['Salaires', '6411', 'people', 'salaire,paie,remuneration', 'Salaires des personnes employées.'],
	[
		'Charges sociales',
		'645',
		'people',
		'urssaf,retraite,prevoyance,mutuelle,charges',
		'Cotisations sociales et de prévoyance.'
	],
	[
		'Médecine du travail',
		'6475',
		'people',
		'medecine,visite medicale,sante au travail',
		'Services de santé au travail.'
	]
];

export const assetCategories: Seed[] = [
	[
		'Immobilisation : bateaux, moteurs et matériel nautique',
		'2188',
		'equipment',
		'bateau,moteur,kayak,planche,deriveur,catamaran,zodiac',
		'Bateau, moteur, kayak… gardé plusieurs années. Pas une réparation ni un petit achat.'
	],
	[
		'Immobilisation : voiles, mâts et gréements',
		'2181',
		'equipment',
		'voile,mat,greement,foc,trampoline',
		'Jeu de voiles, mât, gréement complet… gardé plusieurs années. Pas un cordage ni de l’accastillage courant.'
	],
	[
		'Immobilisation : outillage et machines',
		'215',
		'equipment',
		'machine,outil,outillage,compresseur',
		'Machine ou outillage d’atelier gardé plusieurs années. Pas un petit outil.'
	],
	[
		'Immobilisation : véhicules et remorques',
		'2182',
		'equipment',
		'vehicule,voiture,camion,utilitaire,remorque',
		'Véhicule ou remorque gardé plusieurs années. Pas son carburant ni son entretien.'
	],
	[
		'Immobilisation : matériel informatique et de bureau',
		'2183',
		'equipment',
		'ordinateur,imprimante,tablette,ecran',
		'Ordinateur, imprimante… gardé plusieurs années. Pas un abonnement ni une facture de téléphone.'
	],
	[
		'Immobilisation : mobilier',
		'2184',
		'equipment',
		'meuble,table,chaise,armoire',
		'Meubles gardés plusieurs années.'
	]
];

export const incomeCategories: Seed[] = [
	[
		'Prestations de services',
		'706',
		'income',
		'stage,cours,location,prestation,groupe',
		'Activités, stages et prestations facturées.'
	],
	['Ventes de marchandises', '707', 'income', 'buvette,boutique,vente', 'Produits revendus.'],
	['Parrainages', '7063', 'income', 'sponsor,parrainage', 'Sponsoring avec contrepartie.'],
	['Produits annexes', '708', 'income', 'annexe,mise a disposition', 'Recettes accessoires.'],
	[
		'Subventions',
		'741',
		'income',
		'subvention,mairie,region,departement',
		'Subventions d’exploitation.'
	],
	['Dons', '7541', 'income', 'don,donateur', 'Dons manuels.'],
	['Mécénat', '7542', 'income', 'mecenat,mecene', 'Mécénat sans contrepartie.'],
	['Cotisations des adhérents', '756', 'income', 'cotisation,adhesion', 'Cotisations reçues.'],
	['Produits financiers', '768', 'income', 'interet,placement', 'Intérêts reçus.'],
	[
		'Subvention d’investissement reçue',
		'131',
		'income',
		'subvention,investissement,equipement,mairie,region',
		'Aide pour acheter du matériel durable. Pas une aide au fonctionnement.'
	]
];
