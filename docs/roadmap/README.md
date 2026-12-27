# Feuille de route

Ce dossier réunit **ce que l'on envisage** de faire dans l'application, avant que ce soit décidé, maquetté ou
développé. Il ne décrit pas ce qui existe : pour cela, voir [journeys.md](../journeys.md) (parcours actuels),
[DAT.md](../DAT.md) (architecture) et [DEX.md](../DEX.md) (exploitation).

## Comment ranger une idée

Une fiche par sujet, un fichier par fiche, nommé d'après son sujet (`communication-courriels.md`). On part du
[modèle](_modele.md). Les maquettes cliquables restent dans [../maquettes/](../maquettes/) (leur
[README](../maquettes/README.md) les liste) ; la fiche les cite.

| Statut               | Veut dire                                                                                 | Ce qu'on attend de la fiche                                                           |
| -------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Idée**             | Une phrase ou un paragraphe : un besoin, pas encore une solution.                         | Le besoin, qui est concerné.                                                          |
| **Proposition**      | Analyse faite, maquette éventuelle, **rien n'est décidé**.                                | Le modèle ci-dessous, rempli, avec ses questions ouvertes.                            |
| **Validée**          | Le propriétaire a tranché les questions ouvertes. Les décisions sont écrites.             | Décisions datées ; découpage en lots ; décision d'architecture si besoin (`../adr/`). |
| **En développement** | Des lots sont construits (le plan est dans la fiche, comme `plateforme-applications.md`). | Avancement par lot.                                                                   |
| **Livrée**           | Tout est publié.                                                                          | La fiche pointe vers les documents de référence ; on la garde comme historique.       |
| **Abandonnée**       | On ne le fera pas, ou plus.                                                               | Une ligne : pourquoi.                                                                 |

Règles :

1. **Une fiche ne contient que ce qui n'est pas encore vrai.** Quand un lot est livré, son contenu passe dans
   `journeys.md`, `DAT.md`, `DEX.md` et le manuel (règle « documentation dans le même changement »), et la fiche ne
   garde qu'un renvoi.
2. **Les faits à vérifier sont marqués** « À vérifier » avec la source à consulter, comme dans
   [parcours-cibles.md](../parcours-cibles.md) ; une fois vérifiés, la source va dans le document de référence
   (`accounting.md` pour la comptabilité).
3. **Pas de donnée réelle** dans une fiche ni une maquette : le dépôt est public (noms et chiffres fictifs).
4. **Rien n'est développé, étiqueté ni publié sans l'accord du propriétaire** ; une fiche « Proposition » n'engage
   pas.
5. Un sujet qui en recoupe un autre le dit en tête de fiche (« Dépend de », « Recoupe »).

## Sujets

| Sujet                                                         | Statut           | Dernière mise à jour | Fiche                                                    | Maquette                                                                                           | Recoupe                                                              |
| ------------------------------------------------------------- | ---------------- | -------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Adhérents : import OuiRésa, catégories, cotisation et licence | En développement | 2026-12-24           | [adherents-ouiresa.md](adherents-ouiresa.md)             | [adherents.html](../maquettes/adherents.html)                                                      | Communication par e-mail (**préalable**), Adhésions, Ventes externes |
| Communication par e-mail (envois groupés aux adhérents)       | En développement | 2026-12-24           | [communication-courriels.md](communication-courriels.md) | [communication.html](../maquettes/communication.html), [courriel.html](../maquettes/courriel.html) | Adhérents (**dépend de**), Notifications                             |
| Actions de l'équipe, événements et agendas                    | Développée       | 2026-12-27           | [actions-equipe.md](actions-equipe.md)                   | [equipe-actions.html](../maquettes/equipe-actions.html)                                            | Temps de travail, Maintenances, Notifications                        |
| Notifications (prévenir sans ouvrir l'application)            | Idée             | 2026-12-22           | [../notifications.md](../notifications.md)               | aucune                                                                                             | Communication par e-mail (file d'envoi, transport SMTP)              |

## Idées en vrac

Une ligne par idée qui n'a pas encore de fiche. La date évite d'en perdre le fil ; on les promeut en fiche quand on
s'en occupe.

- _(vide pour l'instant)_
