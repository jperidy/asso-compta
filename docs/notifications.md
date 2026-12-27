# Notifications (à prévoir)

Aujourd'hui, tout se lit sur le tableau de bord. Plus tard, un système de notification global (e-mail, et
peut-être autre canal) pourra prévenir sans qu'il faille ouvrir l'application. Ce fichier recense, au fil des
parcours, ce qui peut en faire l'objet. Seul envoi développé : le résumé hebdomadaire des actions de
l'équipe (lundi, une personne à la fois, rien s'il n'y a rien à dire) ; les maintenances confiées à quelqu'un y figurent. Dans l'application, les nombres du menu et,
pour le matériel, une cloche en haut de l'écran signalent ce qui attend (30 jours à l'avance pour les
maintenances et les échéances).

Pour chaque événement : qui est prévenu, quand, et si la personne peut le régler.

| Événement                                                                                        | Destinataire                  | Délai ou seuil                                 | Parcours                 |
| ------------------------------------------------------------------------------------------------ | ----------------------------- | ---------------------------------------------- | ------------------------ |
| Entrée ou sortie de caisse sans pièce                                                            | Directeur                     | 10 jours (réglable)                            | Caisse                   |
| Rappel de comptage de la caisse                                                                  | Directeur                     | Mensuel (réglable)                             | Caisse                   |
| Facture fournisseur proche de l'échéance                                                         | Trésorier                     | 10 jours avant                                 | Dépenses                 |
| Facture fournisseur en retard                                                                    | Trésorier                     | Le lendemain de l'échéance                     | Dépenses                 |
| Facture client non réglée (relance au client)                                                    | Directeur, puis le client     | Après l'échéance (30 jours par défaut)         | Ventes                   |
| Note de frais soumise à approuver                                                                | Approbateur                   | À la soumission                                | Notes de frais           |
| Dernier relevé de banque ancien ou trou entre deux imports                                       | Trésorier                     | 60 jours (la banque ne donne que 90 jours)     | Banque                   |
| Ligne de banque sans rapprochement                                                               | Trésorier                     | 15 jours                                       | Banque                   |
| Versement de convention attendu non arrivé                                                       | Directeur                     | À la date prévue + 15 jours                    | Conventions              |
| Compte rendu de subvention à remettre                                                            | Directeur                     | 30 jours avant                                 | Conventions              |
| Maintenance, contrôle ou péremption du matériel bientôt à échéance, ou en retard                 | Responsable de la maintenance | 30 jours avant                                 | Inventaire               |
| Problème signalé sur un matériel (QR code ou équipe)                                             | Équipe du matériel            | Dès le signalement, jusqu'à traitement         | Inventaire               |
| Heures du jour non saisies (hors congé et jour sans travail prévu ; désactivable par le salarié) | Le salarié                    | En fin de journée (push navigateur, développé) | Mes heures               |
| Brouillon oublié                                                                                 | Son auteur                    | 7 jours                                        | Dépenses, notes de frais |
