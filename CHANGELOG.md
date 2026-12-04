# Historique des versions

Les nouveautés de chaque version de NATIA. Les fichiers d'installation sont sur la page
[Releases](https://github.com/Buntasam/NATIA/releases).

## [Non publié]

### IA intégrée
- **Vous choisissez le modèle** : plus de téléchargement automatique du modèle conseillé. L'assistant de bienvenue, le panneau IA et les paramètres affichent la liste des modèles, avec le badge « Recommandé pour ce PC » ; rien n'est téléchargé avant votre clic, et le moteur llama.cpp vient avec le premier modèle.

### Interface
- **Point du « i »** : il est maintenant posé juste au-dessus du « i », partout (sur l'anneau dans le grand logo).
- **Animation du logo à chaque lancement** : l'anneau se trace et le satellite fait le tour avant de se poser sur le « i », même quand l'app démarre vite (et non plus seulement après une mise à jour). Logo fixe si Windows réduit les animations.
- Le logo n'apparaît plus en double : il reste dans la barre de titre et quitte l'en-tête de la barre latérale, où le bouton **Verrouiller** prend sa place, à gauche.
- **Logo en petit format** : dans la barre des tâches, la zone de notification, Alt+Tab et la barre de titre, le logo perd son anneau (réduit à un trait flou) et ses lettres sont agrandies. Windows utilise enfin les images prévues pour ces tailles au lieu de réduire l'image de 256 px.

### Nouveautés
- **Mode réunion** (`Ctrl+Shift+M`, ou l'icône en haut de la barre latérale) : enregistrez une réunion, elle est transcrite au fil de l'eau sur ce PC par Whisper (environ toutes les 30 secondes, pause possible). À la fin, l'IA rédige un **compte rendu** (résumé, décisions, tâches avec leurs échéances) suivi de la transcription, dans une note avec le tag « réunion ». Le son n'est jamais gardé ; le verrouillage automatique attend la fin de la réunion.
- **Graphe des liens** (`Ctrl+Shift+G`, ou « Graphe » sous la liste des notes) : les notes reliées par `[[…]]`, colorées par dossier ; zoom, déplacement, clic pour ouvrir, vue autour de la note ouverte (distance 1 à 3), notes isolées en option et recherche.
- **Formules** LaTeX : `$$x^2$$` dans le texte, `$$$…$$$` centrée, ou `/formule` ; un clic ouvre l'éditeur avec aperçu. **Diagrammes** Mermaid : `/diagramme`, le dessin suit le texte du bloc. Les deux passent à l'export et à l'import Markdown (`$…$`, ```mermaid).
- **Capture web** : une extension pour Chrome et Edge (Paramètres → Application → Capture web) envoie la page, le texte sélectionné ou un lien dans NATIA, avec la source et le tag « web ». La page va directement du navigateur à NATIA, nettoyée (ni scripts ni images).

### Démarrage
- Plus d'éclair blanc au lancement : la fenêtre apparaît quand l'interface est prête, déjà aux couleurs du thème.

### Accessibilité
- Lecteurs d'écran : zone de texte de la note, barre latérale (arborescence), panneaux et fenêtres (paramètres, palette, corbeille, modèles…) sont nommés ; tous les interrupteurs et listes des paramètres ont une étiquette.
- Les fenêtres internes gardent le focus clavier tant qu'elles sont ouvertes et le rendent à la note en se fermant.
- Onglets au clavier : `←` `→` `Début` `Fin` pour changer, `Suppr` pour fermer.
- Textes secondaires plus contrastés dans les 9 thèmes.

### Performances
- Testé avec 5 000 notes : ouvrir une note est deux fois plus rapide (la date de chaque ligne de la liste était recalculée lentement) ; la recherche affiche les 100 premiers résultats, puis « Afficher plus » ; le graphe de milliers de notes se met en place sans figer la fenêtre.

### Sécurité
- **Plus aucune alerte de sécurité** (npm et Rust) :
  - bibliothèque ZIP passée de la version 2.6 à la 9.9 (export, sauvegardes, imports) : les entrées chiffrées tronquées sont désormais refusées. Les sauvegardes existantes, protégées ou non, s'ouvrent toujours ;
  - la mise à jour automatique n'embarque plus de décompression ZIP (les mises à jour sont des `.exe`), et donc plus le code vulnérable correspondant ;
  - lecture XML (quick-xml) et plusieurs dépendances corrigées ;
  - outils de construction et de test mis à jour (Vite 8, Vitest 5) : l'interface se construit en 2 s au lieu de 30.

## [7.0.0] — 2026-12-02

### Interface
- **Écran d'accueil au lancement** : sans note ouverte, NATIA propose de rouvrir la dernière note (`Entrée`) ou d'en créer une (`Ctrl+N`), avec les 5 dernières notes consultées.
- **Barre de titre aux couleurs du thème** : la barre blanche de Windows est remplacée par une barre intégrée (logo, titre de la note, réduire / agrandir / fermer). Double-clic pour agrandir, glisser pour déplacer.
- **Liste des notes plus riche** : le début du texte s'affiche sous le titre, la date devient relative (« il y a 5 min », « hier », « mardi ») avec la date complète au survol. Une version compacte se choisit dans Paramètres → Apparence → Liste des notes.
- **Onglets** plus lisibles : contraste renforcé, onglet actif mieux marqué, largeur minimale pour garder un titre lisible quand beaucoup d'onglets sont ouverts.
- **Écrans vides harmonisés** (corbeille, tâches, pièces jointes, conflits, post-its, sommaire, calendrier…) : une icône, une phrase, et l'action utile quand il y en a une.
- L'interface vouvoie partout (quelques messages tutoyaient encore).
- **README** refait, en français et en anglais, avec des captures d'écran (`npm run screenshots`).

### Correctifs
- **Surlignage** : le texte surligné restait blanc sur fond jaune en thème sombre, il est désormais foncé et lisible.
- **Fonds et contours transparents** : les nuances d'accent (fond de l'élément actif, bordures légères, survols) ne s'affichaient pas dans plus de 50 fichiers, faute de génération par Tailwind ; elles apparaissent enfin.

### Animations
- **Écran de démarrage complet** au premier lancement et après une mise à jour : l'animation attend que la fenêtre soit affichée pour démarrer et va jusqu'au bout, même si l'app charge en même temps. Le point du logo réapparaît (il restait invisible depuis la 6.5.0). Les lancements suivants montrent le logo fixe puis un fondu court.
- **Fermetures en douceur** : fenêtres, menus et messages disparaissent en fondu (≈ 0,1 s) au lieu de s'effacer d'un coup.
- **Barre latérale** : les dossiers et la liste des tags se déplient et se replient ; une note créée, dupliquée ou déplacée apparaît en glissant, une note supprimée se replie.
- **Tâches** : la case s'enfonce et rebondit au clic, le trait apparaît en fondu ; dans le tableau, il se dessine de gauche à droite.
- **Kanban** : la carte déplacée se soulève (inclinée, ombrée), sa place reste en pointillés, la colonne visée s'éclaire.
- **Onglets et paramètres** : le liseré de l'onglet actif et le fond de la catégorie active glissent d'un élément à l'autre.
- **Chargements** : des lignes grisées qui pulsent remplacent « Chargement… » dans les listes (recherche, notes liées, corbeille, versions, pièces jointes, tâches).
- Les boutons s'enfoncent légèrement au clic. Tout est coupé si Windows réduit les animations.

## [6.6.0] — 2026-12-02

### Premier lancement
- **Assistant de bienvenue** en 6 étapes, tout réglé sans ouvrir les paramètres : langue et conditions, thème et couleur d'accent (aperçu en direct), IA (intégrée en un clic avec barre de progression, ou clé API avec test), mot de passe ou PIN avec clé de récupération, sauvegarde automatique (OneDrive proposé). Chaque étape, sauf les conditions, peut être passée. Remplace l'ancien guide (Paramètres → Application → Revoir le guide).
- **Note de bienvenue** à cocher pour découvrir l'essentiel en faisant.
- Une nouvelle installation utilise par défaut l'IA intégrée au lieu d'Ollama (rarement installé).

### Correctif
- **Dictée vocale** : elle échouait toujours (« Erreur : network ») car la reconnaissance vocale de Chrome n'existe pas dans NATIA. Elle passe par **Whisper sur ce PC** (whisper.cpp 1.9.5, modèles de 82 à 574 Mo, vérifiés par empreinte), hors ligne ; le texte arrive à l'arrêt de l'enregistrement.

### Ergonomie
- **Démarrage plus rapide** : l'animation complète du logo seulement au premier lancement et après une mise à jour ; sinon un fondu court (0,35 s au lieu de 1,7 s).
- **Menus `/` et `[[` au clavier** : `Tab` / `Maj+Tab` passent d'un élément à l'autre (`/titre` puis `Tab` → Titre 2), `Entrée` valide ; les flèches ne ferment plus le menu.
- **Panneau IA sans IA prête** : un bouton « Installer l'IA intégrée (1 clic) » au lieu d'une erreur.

## [6.5.1] — 2026-12-02

### Correctif
- **L'application plantait** (« Erreur de rendu : Maximum update depth exceeded ») dès qu'une note s'ouvrait en 6.5.0 : la barre de mise en forme relançait sans fin l'affichage de l'éditeur depuis le passage à TipTap 3. Un test monte désormais l'éditeur complet pour l'éviter.

### Ergonomie
- Moins de boutons dans la barre latérale : le graphe de la mémoire IA s'ouvre depuis Paramètres → Mémoire IA, l'arborescence devient « Vue d'ensemble », un petit bouton sous la liste des notes.
- Statistiques retirées des paramètres.
- Animations sobres et rapides : fenêtres, menus, panneaux latéraux, messages, changement de note, d'onglet, de catégorie des paramètres et de thème. Coupées si Windows réduit les animations.

## [6.5.0] — 2026-11-30

### Nouveautés
- **Mes modèles** (Paramètres → Intelligence artificielle) : ajouter à l'IA intégrée un ou plusieurs modèles `.gguf` déjà téléchargés, avec un lien vers Hugging Face pour en trouver. Ils se choisissent aussi dans le panneau IA.
- **Tâches récurrentes** : `@chaque lundi`, `@tous les jours`, `@toutes les 2 semaines`, `@chaque mois`… En cochant la tâche (vue Tâches ou note), la suivante est ajoutée avec sa nouvelle échéance.
- **Vue Tableau des tâches** : colonnes En retard / Aujourd'hui / À venir / Sans échéance / Faites ; glisser une tâche change son échéance ou la coche.
- **Encadrés** (info, astuce, attention, danger) via `/` ; un clic sur l'icône change la couleur. Callouts Obsidian (`> [!note]`) à l'import et à l'export Markdown.
- **Filtres dans la palette** (`Ctrl+P`) : `#tag`, `dossier:…`, `@aujourdhui`, `@semaine`, `@mois`, `@15j`…
- **IA sur la note ouverte** : « Proposer des tags » et « Extraire les tâches », à valider avant d'ajouter.

### Ergonomie
- **Barre latérale au clavier** : `Ctrl+Shift+E`, flèches, `Entrée`, `Espace`, `Maj+↑↓`, `Suppr`, `Maj+F10`.
- Langue des prompts : seulement Français / English (l'option « Comme l'interface » disparaît, c'est le choix par défaut).

### Performances
- **Images rangées à part** : les images des notes sont des fichiers chiffrés au lieu d'être écrites dans le texte. Notes, sauvegardes et synchronisation plus légères, texte des images cherchable (OCR). Les anciennes notes sont converties automatiquement ; les exports remettent les images dans la page.

### Projet
- Éditeur passé à **TipTap 3** (3.34.0). Un test vérifie que relire puis réécrire une note garde tout son contenu.

## [6.4.2] — 2026-11-30

### Nouveautés
- **Capture rapide** (`Ctrl+Alt+N`, depuis n'importe quelle application) : une petite fenêtre pour noter une idée ou une tâche, même NATIA réduite.
- **Échéances des tâches** : `@demain`, `@vendredi`, `@15/11` ou une date ; vue « Par échéance », points verts dans le calendrier, notification Windows le jour J.
- **OCR** : le texte des images et des PDF scannés joints est cherchable (OCR intégré à Windows, rien à télécharger).
- **Export en Markdown** de toutes les notes (Paramètres → Données), avec dossiers, images et fichiers joints, lisible par Obsidian.
- **Diagnostic** à copier pour un signalement de bug (mode débogage), sans contenu de note, chemins ni clés.
- **Note du jour** (`Ctrl+D`) : une note datée par jour, rangée dans le dossier « Journal ».
- **Vue Tâches** (`Ctrl+Shift+T`) : toutes les cases à cocher de toutes les notes, filtrables, à cocher sans ouvrir la note ; une tâche se crée directement depuis la vue (dans une note « Tâches », la note du jour ou une note choisie).
- **« Demander à mes notes »** lit aussi le texte des PDF joints.
- **Conflits de synchronisation** : un nuage orange les signale ; comparaison côte à côte, garder l'une ou l'autre version.
- **Écran « Nouveautés »** après une mise à jour (et depuis la palette).

### Ergonomie
- **Sommaire** de la note (`Ctrl+Shift+O`) : les titres à gauche, un clic y amène, la section en cours est surlignée.
- **Barre de mise en forme** au-dessus du texte sélectionné : gras, italique, souligné, barré, surligné, code, lien, titres.
- Une note rouverte reprend **là où on l'avait laissée** (défilement et curseur).
- **« Annuler »** pendant quelques secondes après avoir supprimé une note.
- **Sélection de plusieurs notes** (`Ctrl+clic`, `Maj+clic`) : déplacer, épingler ou supprimer d'un coup.
- **Dupliquer** une note (clic droit ou palette).
- Glisser une note de la barre latérale dans une autre note insère un lien `[[…]]` (plus fiable).
- **Couleur d'accent** au choix (Paramètres → Apparence) ; liens, citations et cases à cocher la suivent.
- Nombre de mots sélectionnés dans la barre d'état.

### Performances
- Barre latérale plus fluide avec beaucoup de notes (moins de rafraîchissements, éléments hors écran non dessinés).
- Démarrage plus léger : le panneau IA, la conversation, l'écran des conditions et le manuel se chargent à l'ouverture ; coloration du code limitée aux langages courants (fichier principal : 1,26 Mo → 1,11 Mo).

### Sécurité
- ammonia (nettoyage du HTML importé) mis à jour : faille XSS corrigée en amont. url et cookie mis à jour.

### Projet
- `Editor.tsx` et `Sidebar.tsx` découpés (`components/editor/`, `components/sidebar/`, `lib/noteExport.ts`, `lib/noteTree.ts`).
- Nouveaux tests : tâches, note du jour, conflits, nouveautés, arbre des dossiers, recherche dans les fichiers joints.

## [6.3.0] — 2026-11-10

### Nouveautés
- **Onglets** : chaque note ouverte prend un onglet au-dessus de l'éditeur. `Ctrl+Tab` pour passer de l'une à l'autre, `Ctrl+W` pour fermer, `Ctrl+1…9` pour aller à un onglet ; glisser un onglet pour le déplacer. Peut se masquer (Paramètres → Apparence).
- **Notes liées** : le panneau Liens montre les notes qui parlent de la même chose, même sans lien `[[…]]` entre elles (par le sens avec l'IA intégrée, sinon par les mots en commun).
- **Tags suggérés** sous chaque note : ceux des notes proches, et les tags existants dont le nom apparaît dans la note. Un clic pour l'ajouter.
- **Glisser-déposer** de fichiers dans une note : les images s'affichent dans la note, les autres fichiers deviennent des fichiers joints.
- **Recherche dans les PDF** joints (et les fichiers texte) : la recherche trouve la note qui contient le fichier.
- **Partage sécurisé** : une note s'enregistre en page HTML chiffrée, protégée par un mot de passe, qui s'ouvre dans n'importe quel navigateur.
- **Indicateur de synchronisation** dans la barre latérale : vert à jour, flèches pendant la synchro, rouge en cas d'erreur. Un clic synchronise.
- **Palette de commandes** enrichie : les commandes s'affichent sous les notes quand elles correspondent au texte tapé, avec leur raccourci ; `Ctrl+Shift+P` ouvre directement les commandes.
- **Mode focus en plein écran** (`F11`).

### Sécurité
- SQLite mis à jour (faille corrigée en amont), ainsi que pulldown-cmark et markdown-it.

### Projet
- Vérification automatique (traductions, tests, build, tests Rust) à chaque push et pull request.
- Audit hebdomadaire des dépendances, mises à jour proposées par Dependabot.
- Tests de l'interface (Vitest) ; recherche sortie de `notes.rs` dans `search.rs`, panneau IA découpé.

## [6.2.6] — 2026-11-09
- Nouveaux logos, qui suivent le thème clair ou sombre, et animation au démarrage.
- Nouvelle icône de l'application.
- Bouton cadenas dans la barre latérale et raccourci `Ctrl+L` pour verrouiller (sans mot de passe, il ouvre la page pour en créer un).

## [6.2.5] — 2026-11-09
- Les conditions d'utilisation sont présentées à nouveau à chaque nouvelle version.
- Téléchargement du moteur de l'IA intégrée plus robuste (nouvelles tentatives, adresse de secours quand GitHub répond 504).

## [6.2.4] — 2026-11-09
- **Fichiers joints** aux notes (PDF, documents…), chiffrés, avec le panneau « Fichiers liés ».
- **Synchronisation entre plusieurs PC** par un dossier partagé, entièrement chiffré ; liaison en un clic avec OneDrive, Dropbox ou Google Drive.
- **Restauration** d'une sauvegarde automatique depuis les paramètres.
- **Import** d'un coffre Obsidian ou d'un export Notion.
- **Recherche intelligente** (par le sens) dans « Toutes mes notes », avec le modèle d'embeddings de l'IA intégrée.
- Sécurité : PIN de 6 chiffres minimum, actions GitHub épinglées, dépendances mises à jour.

## [6.2.2] — 2026-10-23
- Proposition de mise à jour au démarrage (« Mettre à jour » ou « Plus tard ») et message après la mise à jour.
- Guide de démarrage à la place de l'avertissement.
- Sauvegarde automatique, dans le dossier de votre choix.
- « Demander à mes notes » : la conversation IA peut s'appuyer sur toutes vos notes, avec les sources.
- Conversations précédentes : rouvrir, rechercher, renommer, supprimer, insérer dans une note.
- Langue des prompts IA au choix (drapeaux).

## [6.2.1] — 2026-10-23
- Conditions d'utilisation et politique de confidentialité (RGPD), acceptées au premier lancement et après une réinitialisation.

## [6.2.0] — 2026-10-23
- **IA intégrée** : un modèle qui tourne sur le PC, sans Ollama ni compte, téléchargeable depuis les paramètres.
- Choix du modèle de l'IA intégrée directement dans le panneau IA.

## Versions précédentes
Voir la page [Releases](https://github.com/Buntasam/NATIA/releases).

[6.5.1]: https://github.com/Buntasam/NATIA/releases/tag/v6.5.1
[6.5.0]: https://github.com/Buntasam/NATIA/releases/tag/v6.5.0
[6.4.2]: https://github.com/Buntasam/NATIA/releases/tag/v6.4.2
[6.3.0]: https://github.com/Buntasam/NATIA/releases/tag/v6.3.0
[6.2.6]: https://github.com/Buntasam/NATIA/releases/tag/v6.2.6
[6.2.5]: https://github.com/Buntasam/NATIA/releases/tag/v6.2.5
[6.2.4]: https://github.com/Buntasam/NATIA/releases/tag/v6.2.4
[6.2.2]: https://github.com/Buntasam/NATIA/releases/tag/v6.2.2
[6.2.1]: https://github.com/Buntasam/NATIA/releases/tag/v6.2.1
[6.2.0]: https://github.com/Buntasam/NATIA/releases/tag/v6.2.0
