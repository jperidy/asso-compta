# ADR 0003 : écritures et documents émis immuables

Statut : accepté. Rédigé après coup.

## Contexte

Les comptes sont repris par un cabinet comptable ; une écriture qui change sans trace ne peut pas être
contrôlée.

## Décision

Une écriture n’est ni modifiée ni supprimée : on contre-passe puis on repasse. Un document de vente
émis est immuable ; une facture s’annule par un avoir. Seuls les services écrivent les données métier.

## Alternatives écartées

Modifier en gardant un historique à part (deux vérités à maintenir).

## Conséquences

Une correction produit des lignes en plus. Le contrôle des données vérifie que chaque contre-passation
est l’opposé exact de l’écriture annulée. Les règles comptables et leurs sources sont dans
[accounting.md](../accounting.md).
