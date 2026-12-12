# ADR 0004 : compteurs du menu relus à intervalle, sans websocket

Statut : accepté (12/12/2026).

## Contexte

Les pastilles du menu et la notification du matériel doivent rester justes quand plusieurs personnes
travaillent en même temps. L’application tourne sur un hébergement mutualisé derrière Passenger, où
le nombre de processus et de connexions ouvertes est limité.

## Décision

Le navigateur relit `/compteurs` toutes les 30 secondes tant que l’onglet est visible, au retour sur
l’onglet et à chaque changement de page. Seuls les compteurs sont rafraîchis : la page affichée n’est
pas rechargée sous les doigts de quelqu’un qui saisit.

## Alternatives écartées

- Websocket : une connexion permanente par onglet, un serveur différent de celui de l’adaptateur, et
  une diffusion entre processus à ajouter.
- Server-Sent Events : même connexion permanente, qui compte dans les limites de l’hébergeur.

## Conséquences

L’action d’une autre personne apparaît en 40 secondes au plus (30 de relecture, 10 de mémoire côté
serveur). Le contenu d’une page, lui, se met à jour quand on y retourne. Cette relecture ne déclenche
pas la sauvegarde quotidienne et ne prolonge pas une session.
