# Dette technique et écarts connus

Chaque ligne dit ce qui sort de la liste. On retire la ligne quand c’est fait.

## Exploitation

| Sujet                       | État                                                                                                                              | Sortie                                             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Mise à jour sur le serveur  | Jamais essayée                                                                                                                    | L’essayer sur o2switch et noter le résultat        |
| Stockage S3 et Google Drive | Jamais essayés avec un vrai compte                                                                                                | Essai de bout en bout (sauvegarde et justificatif) |
| Serveur Linux (VPS)         | Jamais essayé                                                                                                                     | Suivre le README sur un vrai serveur               |
| Surveillance                | Échec de sauvegarde signalé par e-mail aux administrateurs si l’envoi est réglé ; aucune autre alerte (espace disque, base lente) | Étendre selon les besoins                          |

## Fonctions et comptabilité

| Sujet                      | État                                                                                                                                                                                  | Sortie                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Reports à nouveau          | Le détail par client et fournisseur n’est pas repris                                                                                                                                  | Reporter par tiers                         |
| Bilan                      | L’application n’en produit pas                                                                                                                                                        | Hors périmètre tant que le cabinet le fait |
| Compte bancaire            | Un seul compte courant (512) pour le rapprochement                                                                                                                                    | Plusieurs comptes                          |
| Paiement en plusieurs fois | Ne se rapproche pas avec plusieurs opérations bancaires                                                                                                                               | Rapprochement multiple                     |
| Maintenance périodique     | Chaque échéance se planifie à la main                                                                                                                                                 | Répétition proposée au moment de « Fait »  |
| Notifications              | Rien par e-mail ([notifications.md](notifications.md))                                                                                                                                | Envoi des rappels                          |
| Temps de travail           | Repos, amplitude et majorations des jours de repos non calculés ; congés non acquis mois par mois ; pas d’import de tableur ; une saisie non enregistrée se perd si on ferme l’onglet | Saisir les horaires de début et de fin     |
| Points à valider           | Voir [accounting.md](accounting.md)                                                                                                                                                   | Réponse du cabinet comptable               |

## Technique

| Sujet                       | État                                                                                                                                                                            | Sortie                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Accessibilité               | Contrôles automatiques seulement, PDF non balisés                                                                                                                               | Audit RGAA ([accessibility.md](accessibility.md))                                 |
| `npm audit`                 | `mysql2` et `effect` (tirés par la ligne de commande Prisma) sont forcés par `overrides` vers les versions corrigées ; la CI refuse une alerte haute                            | Retirer les `overrides` à la montée vers Prisma 8                                 |
| Fichiers retirés            | Le lien est supprimé, le fichier reste ; le contrôle des fichiers les liste, et les met de côté sur le disque seulement                                                         | Mise de côté sur S3 et Drive ; contrôle planifié                                  |
| Mémoire par processus       | Compteurs du menu gardés par processus ; l’hébergement vise une instance                                                                                                        | Vérifier avant de passer à plusieurs                                              |
| Données personnelles (RGPD) | Pas de registre des traitements, de durée de conservation (adhérents, temps de travail), de journal des lectures de données de personnel, ni de chiffrement de la base au repos | À faire plus tard                                                                 |
| Connexion                   | Comptage par adresse en place ; ce que Passenger transmet comme adresse n’a pas été constaté sur l’hébergement                                                                  | Vérifier sur o2switch, et ajouter une double authentification des administrateurs |
