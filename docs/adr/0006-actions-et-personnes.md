# ADR 0006 : une action a une personne, pas un compte

Date : 2026-12-27. Statut : accepté.

## Contexte

L’équipe confie des tâches à des salariés et à des bénévoles. Beaucoup de bénévoles n’ont ni compte ni contrat. Les
maintenances planifiées existent déjà dans l’inventaire, les heures prévues dans le temps de travail.

## Décision

- Le responsable d’une action est un `TeamMember`, relié au besoin à un compte, un contrat ou une fiche de contact.
- Une maintenance confiée n’est pas copiée : la ligne du journal désigne l’action, qui possède la date et le libellé.
- Le travail se place par jour et en minutes, sans heure de début. Le temps libre se calcule depuis les heures prévues.
- Le temps passé sur une action reste facultatif et n’alimente jamais les heures travaillées.

## Conséquences

Un bénévole reçoit des actions sans accès à l’application ; un relais note l’avancement à sa place. Deux relevés de temps
ne peuvent pas se contredire. Il n’y a pas d’agenda heure par heure, ni d’échange avec un agenda externe.
