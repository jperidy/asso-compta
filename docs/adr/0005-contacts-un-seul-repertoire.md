# ADR 0005 : un seul répertoire de contacts, deux fiches reliées

Statut : accepté (27/12/2026).

## Contexte

Les personnes étaient à deux endroits : le registre des adhérents (`Person`, alimenté par la billetterie) et les
contacts comptables (`Contact`, clients et fournisseurs des factures). Une même personne avait souvent deux fiches,
dans deux applications, « Adhésions » et « Partenaires ».

## Décision

L’interface ne montre plus qu’un répertoire (`/repertoire`), une ligne par personne ou structure. Les deux tables
restent, reliées une à une par `Person.contactId` :

- `Person` porte l’identité et les coordonnées ; `Contact` porte ce que les pièces comptables citent (nom de
  facturation, étiquettes client, fournisseur, partenaire…).
- Les coordonnées suivent la personne. Le nom de facturation n’est jamais changé tout seul : l’import des ventes
  retrouve ses clients par ce nom.
- Les fiches de même nom et de même adresse sont réunies à l’import ou sur demande ; de même nom seulement, une
  personne décide. Réunir se défait.

Les droits enregistrés ne changent pas : les anciennes applications deviennent des parties (« Contacts : personnes et
adhésions », « Contacts : fournisseurs et partenaires »). Qui n’a qu’une partie ne voit que ses lignes.

## Alternatives écartées

- Fondre les deux tables : toutes les pièces émises pointent vers `Contact` ; la migration serait irréversible, sur des
  données comptables, pour le même résultat à l’écran.
- Une étiquette libre : « fournisseur » et « client » commandent les formulaires, un texte libre ne le peut pas.

## Conséquences

Lire un contact passe par `services/directory-list.ts`, qui réunit les deux sources ; toute écriture passe par
`services/contact-links.ts` ou `services/members.ts` pour garder les coordonnées d’accord.
