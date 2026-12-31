# La maison

Une carte Home Assistant qui montre la maison en coupe : chaque pièce est une fenêtre, dont la vitre reflète le ciel et qui s'allume avec la lumière, affiche sa température et son mode de chauffage, et le jardin regroupe les caméras, les lampadaires et le repas du soir. Le ciel suit l'heure et la météo.

<p>
  <img src="images/telephone.png" alt="La carte sur un téléphone, la nuit" width="300">
  <img src="images/ordinateur.png" alt="La carte sur un ordinateur, le jour" width="560">
</p>

Aucune dépendance, aucune requête hors de Home Assistant.

## Ce qu'elle fait

- **Fenêtres** : elles s'allument avec la lumière de la pièce, plus ou moins fort selon l'intensité.
- **Ampoule** : un appui allume ou éteint, un appui long ouvre un curseur d'intensité.
- **Température** : un appui ouvre le thermostat. Une flamme vacille quand la pièce chauffe, et une étiquette indique le mode (Éco, Confort, Hors-gel, Sécurité…).
- **Nom de la pièce** : un appui ouvre la page de la pièce, si tu en indiques une.
- **Ouvertures** : une ligne « Ouvert : … » en haut de la carte et « Ouverte » dans les pièces équipées d'un détecteur, seulement quand quelque chose est ouvert. En option, porte d'entrée et porte de garage dessinées sous la maison.
- **Présence** : sous le prénom, « À la maison », le nom de la zone (école, sport…) ou « Absent », d'après un suivi de position (Family Link, application mobile…).
- **Télé et musique** : quand une télé est allumée, une lueur d'écran monte du bas de la fenêtre et change de couleur à chaque plan, avec une petite télé dans le coin ; des notes s'échappent quand une enceinte joue. La carte trouve seule les lecteurs rangés dans chaque pièce de Home Assistant.
- **Four** : quand il chauffe, une lueur de braise respire en bas de la fenêtre, des étincelles montent et un petit four fume dans le coin. À activer avec `four` dans la pièce.
- **Lave-linge** : quand il tourne, l'eau clapote en bas de la fenêtre, des bulles montent et un petit tambour tourne dans le coin. À activer avec `lave_linge` dans la pièce.
- **Ciel** : jour, aube et nuit étoilée, nuages, pluie, neige, orage, brouillard. Le toit se couvre de neige quand il gèle, et la cheminée fume quand une pièce chauffe.
- **Jardin** : caméras qui pulsent quand un détecteur se déclenche, lampadaires, et le repas du soir : un petit panneau d'ardoise entre les lampadaires sur téléphone (un appui l'affiche en grand), une grande ardoise sur PC et tablette.
- **Escalier et palier** : la fenêtre ronde du toit s'allume avec leurs lumières, sans prendre la place d'une pièce. Un appui allume ou éteint tout. À activer avec `escalier`.
- **Décembre** : guirlande sur le toit et couronne. Si tu indiques tes vraies guirlandes, celle du toit suit leur état et un appui sur le toit les allume ou les éteint.
- **Grand écran** : sur PC ou tablette, la carte s'agrandit et place le jardin à droite de la maison.
- **« Tout éteindre »** demande un second appui pour confirmer.
- **Sobriété** : les animations s'arrêtent si le téléphone demande de réduire les animations.

## Installation

### Avec HACS

1. Dans HACS, menu **⋮ → Dépôts personnalisés**.
2. Colle l'adresse de ce dépôt, choisis le type **Dashboard**, puis **Ajouter**.
3. Cherche **La maison** dans HACS et télécharge-la.
4. Recharge l'application (ou le navigateur).

HACS déclare lui-même la ressource. La police de l'ardoise est installée avec la carte.

### À la main

1. Copie le contenu du dossier `dist/` dans `/config/www/la-maison/`.
2. **Paramètres → Tableaux de bord → ⋮ → Ressources** : ajoute `/local/la-maison/la-maison-card.js`, de type **Module JavaScript**.

## Configuration

La carte se met de préférence dans une vue de type **panneau**, pour occuper tout l'écran.

Exemple minimal :

```yaml
type: custom:la-maison-card
exterieur: sensor.temperature_exterieure
rdc:
  - nom: Salon
    thermostat: climate.salon
    lumiere: light.salon
  - nom: Cuisine
    lumiere: light.cuisine
etage:
  - nom: Chambre
    thermostat: climate.chambre
    lumiere: light.chambre
```

Exemple complet :

```yaml
type: custom:la-maison-card
exterieur: sensor.temperature_exterieure   # température « dehors », neige sur le toit à 0 °C
soleil: sun.sun                            # jour, aube et nuit
meteo: weather.maison                      # nuages, pluie, neige, orage, brouillard
repas: sensor.menu_du_soir                 # ardoise « Ce soir »
ardoise: auto                              # auto, panneau, haut ou bas

etage:          # côte à côte sous le toit, 4 par rangée au plus (réglage colonnes)
  - nom: Léa
    thermostat: climate.lea
    page: /maison/lea
    photo: /local/photos/lea.jpg
    localisation: device_tracker.lea_family_link
  - nom: Bureau
    lumiere: light.bureau

rdc:            # comme l'étage ; style_rdc: grand pour de grandes tuiles
  - nom: Cuisine
    icone: mdi:silverware-fork-knife
    lumiere: light.cuisine
    four: binary_sensor.four_en_marche
  - nom: Salon
    thermostat: climate.salon
    lumiere: light.salon
    zones: [Salon, Salle à manger]
  - nom: Entrée
    thermostat: climate.entree
    lumiere: light.entree
    prise: switch.prise_entree

cameras:        # avec 3 caméras, la première passe en grand sur PC
  - nom: Porche
    camera: camera.porche
    detecteur: binary_sensor.porche_personne

lampes:
  - nom: Terrasse
    lumiere: light.terrasse

porte: binary_sensor.porte_entree   # dessine la porte d'entrée, qui s'ouvre avec le capteur
garage: binary_sensor.porte_garage  # dessine la porte du garage, qui s'enroule à l'ouverture
alarme: alarm_control_panel.alarmo  # bouton d'activation à côté de « Tout éteindre »
guirlandes: [switch.guirlande_facade, light.sapin]   # un appui sur le toit les allume ou les éteint
escalier:                           # la fenêtre ronde du toit s'allume avec ces lumières
  - nom: Palier
    lumiere: light.palier
  - nom: Escalier
    lumiere: light.escalier
tout_eteindre: all                  # all, une liste de lumières, ou false pour masquer le bouton
alertes: true
decorations: auto                   # auto (décembre), on ou off
disposition: auto                   # auto, portrait ou paysage
zoom_max: 2.5                       # 1 pour ne jamais agrandir
```

### Réglages généraux

| Réglage | Par défaut | Effet |
|---|---|---|
| `exterieur` | aucun | Capteur de température extérieure |
| `soleil` | `sun.sun` | Jour, aube et nuit |
| `meteo` | aucun | Entité `weather` qui anime le ciel |
| `repas` | aucun | Capteur dont la valeur s'affiche sur l'ardoise. S'il a un attribut `url`, un appui ouvre ce lien |
| `ardoise` | `auto` | Où montrer le repas : `panneau` (petit panneau entre les lampadaires, un appui l'agrandit), `haut` ou `bas` du jardin (grande ardoise). `auto` : panneau sur téléphone, grande ardoise en haut sur grand écran |
| `guirlandes` | aucune | Tes vraies guirlandes (prises, lumières…) : la guirlande du toit suit leur état, et un appui sur le toit les allume ou les éteint toutes. Visible quand les décorations sont affichées |
| `escalier` | aucune | Lumières de l'escalier et du palier : une entité, une liste d'entités, ou une liste `nom` et `lumiere` (le nom sert à la ligne « Allumé : … »). La fenêtre ronde du toit s'allume dès que l'une est allumée ; un appui les éteint toutes, ou les allume toutes si tout est éteint. Si l'une a un variateur, un appui long règle son intensité |
| `alarme` | aucune | Entité `alarm_control_panel` (Alarmo ou autre) : voir « Alarme » ci-dessous |
| `porte` | aucun | Capteur d'ouverture de la porte d'entrée : apparaît dans la ligne « Ouvert : … » quand elle est ouverte |
| `garage` | aucun | Capteur d'ouverture du garage : apparaît dans la ligne « Ouvert : … » quand il est ouvert |
| `dessiner_portes` | `false` | `true` dessine en plus la porte d'entrée (qui pivote) et la porte de garage (qui s'enroule) sous la maison |
| `ligne_ouvertures` | `true` | `false` masque la ligne « Ouvert : … » en haut de la carte ; « Ouverte » reste affiché dans les pièces |
| `tout_eteindre` | `all` | Lumières coupées par le bouton, ou `false` |
| `alertes` | `true` | Liste « À surveiller » : piles faibles, sondes indisponibles, thermostats en sécurité |
| `decorations` | `auto` | Guirlande et couronne |
| `disposition` | `auto` | Disposition sur grand écran |
| `style_rdc` | `compact` | `compact` : tuiles en colonnes comme à l'étage ; `grand` : grandes tuiles, deux par rangée |
| `colonnes` | `4` | Nombre maximal de pièces par rangée ; au-delà, les pièces passent sur plusieurs rangées égales |
| `zoom_max` | `2.5` | Agrandissement maximal sur grand écran |
| `police_ardoise` | police fournie | Autre police (woff2) pour l'ardoise |
| `police_chiffres` | police fournie | Autre police (woff2) pour les températures |

### Pièces (`etage` et `rdc`)

Seul `nom` est obligatoire.

| Clé | Effet |
|---|---|
| `nom` | Nom affiché |
| `thermostat` | Entité `climate` : température, flamme, mode ; un appui ouvre le thermostat |
| `lumiere` | Ampoule de la pièce |
| `prise` | Bouton prise (rez-de-chaussée) |
| `ouverture` | Capteur de porte ou de fenêtre : « Ouverte » s'affiche dans la pièce |
| `localisation` | Suivi de position (`device_tracker`, `person`…) : « À la maison », le nom de la zone ou « Absent » sous le prénom ; un appui ouvre la carte |
| `four` | Capteur du four : l'animation s'affiche quand il vaut `on`, `active`, `running`, `preheat`, `cooking`, `heating`… |
| `lave_linge` | Capteur du lave-linge : l'animation s'affiche quand il vaut `on`, `active`, `running`, `wash`, `rinse`, `spin`… |
| `page` | Page ouverte par un appui sur le nom |
| `zones` | Pièces Home Assistant où chercher télé et enceintes (par défaut : le nom) |
| `medias` | Liste de lecteurs, si la détection par pièce ne convient pas |
| `photo` | Image ronde à la place de l'initiale (étage) |
| `largeur` | Nombre de colonnes occupées (1 par défaut, jusqu'à `colonnes`). À partir de 2, la tuile passe en disposition horizontale : nom et température à gauche, boutons à droite. Avec des largeurs, chaque rangée compte `colonnes` cases |
| `icone` | Icône à la place de l'initiale (ex. `mdi:sofa`). Sans icône ni photo, la carte en choisit une d'après le nom quand il est courant (cuisine, salon, salle de bain, bureau, entrée, chambre…) |
| `initiale` | Lettre affichée à l'étage |

### Jardin

- `cameras` : `nom`, `camera` (obligatoire), `detecteur` (facultatif).
- `lampes` : `nom`, `lumiere` (obligatoire).

### Alarme

`alarme: alarm_control_panel.alarmo` ajoute un bouton sous « Tout éteindre ». Il affiche l'état de l'alarme (arrêt, délai de sortie, activée, délai d'entrée, déclenchée), et un appui ouvre une feuille :

- à l'arrêt : un bouton par mode activé dans l'alarme (absence, présence, nuit, vacances, personnalisé) ;
- en marche : « Désactiver ».

Le code n'est demandé que si l'alarme l'exige pour cette action. La carte ne l'enregistre pas. Avec Alarmo, si un capteur empêche l'activation, son nom s'affiche et « Activer sans ces capteurs » permet de l'ignorer. Si l'activation échoue à la fin du délai de sortie, le bouton indique « Alarme non activée ».

Une erreur dans le YAML s'affiche en clair à la place de la carte.

## Carte de consommation des chauffages

Le même fichier fournit une seconde carte, `custom:la-maison-conso-card` : total du jour en kWh et en euros, 7 derniers jours, et classement des pièces de la plus gourmande à la moins gourmande. Un appui sur un jour affiche son détail, un appui sur une pièce ouvre l'historique de son compteur, et une flamme signale les pièces qui chauffent.

Elle lit les statistiques de Home Assistant (celles du tableau Énergie) : l'historique est là dès l'installation.

```yaml
type: custom:la-maison-conso-card
prix: 0.20                          # € par kWh (heures pleines)
prix_creux: 0.15                    # facultatif, avec heures_creuses
heures_creuses: "1:22-6:22, 13:52-16:52"
pieces:
  - nom: Salon
    energie:
      - sensor.radiateur_1_consommation
      - sensor.radiateur_2_consommation
  - nom: Entrée
    energie: sensor.thermostat_entree_energy
    estime: true
    coefficient: 1.5
```

| Réglage | Par défaut | Effet |
|---|---|---|
| `titre` | `Chauffage` | Titre, ou `false` |
| `prix` | tarif du tableau Énergie | Prix du kWh. Sans prix connu, la carte n'affiche que les kWh |
| `prix_creux`, `heures_creuses` | aucun | Tarif heures creuses et ses plages. Les statistiques étant horaires, une heure à cheval sur deux tarifs est répartie au prorata |
| `jours` | `7` | Nombre de jours affichés (2 à 14) |
| `pieces` | détection | Sans cette liste, la carte prend les modules fil pilote NodOn SIN-4-FP et les capteurs dont l'identifiant contient `fil_pilote`, `pilote_` ou `radiateur`, rangés par pièce |

Pour chaque pièce : `nom`, `energie` (un ou plusieurs compteurs en kWh), `puissance` (capteurs en W ; par défaut ceux du même appareil), `estime: true` pour afficher « estimé » à côté du nom, et `coefficient` pour multiplier le compteur. Versatile Thermostat estime souvent avec une puissance de 1 kW : mets alors la puissance réelle du radiateur en kW.

## Licence

Code sous licence MIT. Les polices Caveat (`dist/caveat.woff2`) et Bricolage Grotesque (`dist/bricolage.woff2`) sont distribuées sous licence SIL Open Font License 1.1 : voir `dist/caveat-LICENCE.txt` et `dist/bricolage-LICENCE.txt`.
