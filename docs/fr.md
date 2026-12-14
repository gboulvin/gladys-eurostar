# Eurostar

Prochains départs Eurostar d'après l'horaire ouvert officiel (cloud). Les heures sont celles de l'horaire : les données ouvertes n'indiquent pas les retards.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Eurostar** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration**. Choisissez la **gare de départ** et, si vous voulez, la **gare d'arrivée** (un nom de gare ou de ville : Paris-Nord, Londres, Bruxelles...). Laissez l'arrivée vide pour suivre tous les trains au départ de la gare. **Alerte de départ** règle le délai du déclencheur de scène, **Intervalle de rafraîchissement** la fréquence de mise à jour. Le bouton **Tester les horaires** vérifie le téléchargement. L'horaire vient des données ouvertes d'Eurostar et reste en cache une journée.

## Utilisation

L'appareil **Eurostar next departure** (à ajouter depuis les appareils découverts) donne les minutes avant le prochain départ et un texte comme `17:31 · 9040 → Paris-Nord`. Les heures sont celles de l'horaire, à l'heure locale de chaque gare : le flux ouvert ne publie aucun retard, un train en retard n'est donc pas signalé.

## Scènes et tableaux de bord

- **Déclencheur « Départ imminent »** : se produit une fois par train quand il part dans le délai configuré. Variables : train, origin, destination, departure_time, minutes.
- **Action « Lire le prochain départ »** : sorties found, train, departure_time, minutes, pour le trajet configuré ou pour des gares choisies dans la scène.
- **Action « Actualiser les horaires »** : retélécharge l'horaire.
- **Widget « Prochains trains Eurostar »** : les quatre prochains départs avec les minutes restantes, et un bouton d'actualisation.
