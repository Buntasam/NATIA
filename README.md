<div align="center">

<img src="fablenote/src-tauri/icons/128x128.png" width="96" alt="Logo NATIA" />

# NATIA

**Vos notes, sur votre PC. Chiffrées, rapides, avec une IA qui ne sort pas de chez vous.**

[![Dernière version](https://img.shields.io/github/v/release/Buntasam/NATIA?label=version&color=d97757)](https://github.com/Buntasam/NATIA/releases/latest)
![Windows 10 et 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078d4)
[![Licence](https://img.shields.io/badge/licence-code%20source%20consultable-645c52)](LICENSE)

**Français** · [English](README.en.md)

🇫🇷 Développé en France

<img src="docs/screenshots/editor-dark.png" alt="NATIA : une note de réunion ouverte, avec la barre latérale des dossiers et les onglets" width="900" />

</div>

---

NATIA est une application de prise de notes pour **Windows**. Tout est stocké sur votre PC, sans compte ni abonnement : un éditeur riche, des tâches avec échéances, une IA qui peut tourner entièrement en local, la dictée vocale et le chiffrement de toutes vos données.

- **Local d'abord.** Aucune donnée ne quitte le PC tant que vous ne choisissez pas une IA en ligne.
- **Chiffré.** Avec un mot de passe, notes, titres, tags, fichiers joints et paramètres sont chiffrés en AES-256-GCM.
- **IA intégrée.** Un modèle choisi et installé sur le PC répond sans Internet. Claude, OpenAI, Gemini, Mistral et Ollama restent disponibles.
- **Pensée pour le clavier.** Palette `Ctrl+P`, menu `/`, liens `[[…]]`, et la plupart des actions ont leur raccourci.

## Aperçu

| | |
|---|---|
| <img src="docs/screenshots/start.png" alt="Écran de reprise : rouvrir la dernière note ou en créer une" /> | <img src="docs/screenshots/tasks-board.png" alt="Tâches de toutes les notes en tableau : en retard, aujourd'hui, à venir, faites" /> |
| **Reprendre où vous en étiez**. Au lancement, rouvrez la dernière note (`Entrée`) ou partez d'une page blanche. | **Toutes vos tâches**, de toutes vos notes, en liste ou en tableau. Glissez une carte pour changer son échéance. |
| <img src="docs/screenshots/ai-panel.png" alt="Panneau IA : corriger, résumer, proposer des tags, extraire les tâches" /> | <img src="docs/screenshots/editor-light.png" alt="Une note de voyage en thème clair" /> |
| **L'IA sur la note ouverte** : corriger, résumer, traduire, extraire les tâches, poser une question. | **9 thèmes** clairs et sombres, et une couleur d'accent au choix. |

## Installation

1. Téléchargez **`NATIA_x.y.z_x64-setup.exe`** depuis la [dernière version](https://github.com/Buntasam/NATIA/releases/latest).
2. Lancez-le. Un assistant de bienvenue règle la langue, le thème, l'IA, le mot de passe et la sauvegarde en quelques minutes ; chaque étape peut être passée.

L'installeur n'est pas signé : Windows SmartScreen affiche « Windows a protégé votre ordinateur ». Cliquez sur **Informations complémentaires**, puis **Exécuter quand même**. Les mises à jour suivantes sont proposées par NATIA au démarrage et conservent vos notes.

## Fonctionnalités

### Écrire
- **Éditeur riche** : titres, listes, cases à cocher, tableaux, blocs de code, citations, surlignage en couleurs, images.
- **Menu `/`** pour tout insérer au clavier ; `Tab` passe d'un choix à l'autre (`/titre` puis `Tab` → Titre 2).
- **Barre de mise en forme** au-dessus du texte sélectionné.
- **Encadrés** info, astuce, attention, danger.
- **Liens entre notes** `[[Titre]]`, avec les notes qui pointent vers la note ouverte (backlinks).
- **Sommaire** de la note (`Ctrl+Shift+O`) et **chercher / remplacer** (`Ctrl+F`, `Ctrl+H`).
- **Dictée vocale** transcrite sur le PC par Whisper, hors ligne.
- **Mode réunion** (`Ctrl+Shift+M`) : la réunion est transcrite au fil de l'eau sur le PC, puis l'IA rédige le compte rendu (résumé, décisions, tâches avec échéances).
- **Formules** LaTeX (`$$x^2$$`) et **diagrammes** Mermaid (flux, séquence, Gantt…), modifiables dans la note.
- **Enregistrement automatique**, **historique des versions** avec comparaison et restauration (`Ctrl+Shift+H`).

### S'organiser
- **Dossiers imbriqués** avec glisser-déposer, **tags**, couleurs, notes épinglées, **onglets** (`Ctrl+Tab`, `Ctrl+W`).
- **Liste de notes** avec le début du texte et la date relative (« il y a 5 min », « hier »), ou en version compacte.
- **Tâches** de toutes les notes (`Ctrl+Shift+T`) : échéances (`@demain`, `@vendredi`, `@15/11`), **tâches récurrentes** (`@chaque lundi`), rappel Windows, vue **tableau** façon Kanban.
- **Note du jour** (`Ctrl+D`), **calendrier**, **rappels**, **modèles** de notes.
- **Capture rapide** depuis n'importe quelle application (`Ctrl+Alt+N`).
- **Notes liées** : celles qui parlent de la même chose, même sans lien ; **tags suggérés**.
- **Graphe des liens** (`Ctrl+Shift+G`) entre toutes les notes, ou autour de la note ouverte.
- **Capture web** : une extension pour Chrome et Edge envoie une page, une sélection ou un lien dans NATIA, sans passer par Internet.
- **Sélection multiple** dans la barre latérale (`Ctrl+clic`, `Maj+clic`), entièrement utilisable au clavier (`Ctrl+Shift+E`).

### Retrouver
- **Recherche plein texte** dans les titres, les notes, les PDF joints et le texte des images (OCR de Windows), sans tenir compte des accents.
- **Palette** `Ctrl+P` : ouvrir une note ou lancer une commande, avec des filtres `#tag`, `dossier:…`, `@semaine`, `@mois`.
- **« Toutes mes notes »** : posez une question à l'IA, elle répond à partir de vos notes et cite celles qu'elle a utilisées.

### IA
- **IA intégrée** (llama.cpp) avec le modèle de votre choix (celui qui convient à votre PC est signalé) ; ou vos propres modèles `.gguf`.
- **Ollama**, **Claude**, **OpenAI**, **Gemini**, **Mistral**, **Claude Code CLI**.
- Corriger, résumer, renommer, traduire, reformuler en email, continuer le texte, proposer des tags, extraire les tâches, classer les notes.
- **Conversation** avec le contexte de la note, historique enregistré ; **mémoire** de contexte réutilisée dans les prompts ; indicateur quand le texte part vers une IA en ligne.

### Données et sécurité
- **Chiffrement AES-256-GCM** et dérivation **Argon2id**, mot de passe ou PIN, clé liée à votre PC, **clé de récupération**.
- **Verrouillage** automatique après inactivité, avec la session Windows ou à la sortie de veille ; blocage progressif après des erreurs.
- **Sauvegarde automatique** chiffrée dans le dossier de votre choix (OneDrive proposé), restauration en un clic.
- **Synchronisation entre PC** par un dossier partagé, chiffrée de bout en bout, avec gestion des conflits.
- **Fichiers joints** chiffrés avec les notes.
- **Import** Obsidian et Notion, **export** ZIP (protégé ou non), Markdown, PDF, HTML.
- **Partage** d'une note en page HTML protégée par mot de passe.

### Confort
- **Français et anglais** (interface, manuel, prompts).
- Thèmes, couleur d'accent, police et largeur de l'éditeur, mode focus (`F11`).
- Animations sobres, coupées si Windows réduit les animations.
- **Manuel intégré** (Paramètres → Manuel) et liste des raccourcis (`Ctrl+/`).
- Reste dans la zone de notification pour les rappels ; lancement avec Windows en option.

## Raccourcis clavier

| Raccourci | Action |
|---|---|
| `Ctrl+N` | Nouvelle note |
| `Ctrl+P` | Palette : ouvrir une note ou une commande |
| `Ctrl+Shift+P` | Commandes seules |
| `/` | Menu d'insertion (titres, listes, tableau…) |
| `[[` | Lien vers une note |
| `Ctrl+D` | Note du jour |
| `Ctrl+Alt+N` | Capture rapide, depuis n'importe où |
| `Ctrl+Shift+T` | Tâches |
| `Ctrl+Shift+M` | Mode réunion |
| `Ctrl+Shift+G` | Graphe des liens |
| `Ctrl+Shift+A` | Panneau IA |
| `Ctrl+Shift+O` | Sommaire de la note |
| `Ctrl+Shift+H` | Historique des versions |
| `Ctrl+Shift+F` | Recherche globale |
| `Ctrl+Shift+E` | Aller dans la barre latérale |
| `Ctrl+F` / `Ctrl+H` | Chercher / remplacer dans la note |
| `Ctrl+Tab` / `Ctrl+W` / `Ctrl+1…9` | Onglet suivant / fermer / aller à l'onglet n |
| `Alt+←` / `Alt+→` | Note précédente / suivante |
| `F11` | Mode focus |
| `Ctrl+L` | Verrouiller |
| `Ctrl+,` | Paramètres |
| `Ctrl+/` | Tous les raccourcis |

## L'IA

### IA intégrée (recommandée)
Dans l'assistant de bienvenue, ou Paramètres → Intelligence artificielle → IA intégrée. NATIA regarde la mémoire et la carte graphique du PC et signale le modèle qui lui convient ; vous choisissez celui à télécharger. Rien n'est téléchargé sans ce choix, et le moteur [llama.cpp](https://github.com/ggml-org/llama.cpp) vient avec le premier modèle :

| Modèle | Taille | Pour |
|---|---|---|
| Gemma 3 1B | 0,8 Go | PC modeste (8 Go de RAM) |
| Gemma 3 4B | 2,5 Go | 16 Go de RAM ou petite carte graphique |
| Phi-4 mini | 2,5 Go | Alternative à Gemma 3 4B |
| Mistral 7B | 4,4 Go | Carte graphique de 6 Go ou plus |
| Gemma 3 12B | 7,3 Go | Carte graphique de 10 Go ou plus |

Le moteur et les modèles viennent de leurs sources officielles et sont vérifiés par leur empreinte SHA-256. Le moteur n'écoute que sur ce PC, avec une clé changée à chaque démarrage. Un modèle `.gguf` déjà téléchargé s'ajoute dans « Mes modèles ».

### Dictée vocale
La dictée utilise [whisper.cpp](https://github.com/ggml-org/whisper.cpp), installé à la première utilisation avec le modèle de votre choix (de 82 à 574 Mo). L'audio est transcrit sur le PC et n'est envoyé nulle part.

### Ollama et IA en ligne
- **Ollama** : installez [Ollama](https://ollama.com/), téléchargez un modèle (par exemple `ollama pull gemma3:4b`), puis choisissez Ollama dans les paramètres.
- **Claude, OpenAI, Gemini, Mistral** : ajoutez une clé API dans Paramètres → Intelligence artificielle → Clés API & connexions. Le texte envoyé quitte alors votre PC, et NATIA l'indique.

## Sécurité et confidentialité

Sans mot de passe, les notes sont stockées **en clair**. Dès qu'un mot de passe ou un PIN est activé (Paramètres → Sécurité), NATIA chiffre toutes les données personnelles :

- **Algorithmes** : Argon2id (64 Mo, 3 itérations) pour dériver la clé ; AES-256-GCM avec un nonce aléatoire par valeur.
- **Clé liée au PC** : un secret rangé dans le coffre d'identifiants Windows entre dans le calcul. Une copie des données ne s'ouvre pas sur un autre PC, même avec le bon mot de passe.
- **Clé de récupération** : donnée une seule fois, elle rouvre les notes après un oubli, une réinstallation de Windows ou un changement de PC. Gardez-la hors de NATIA.
- **Ce qui reste en clair** : les dates et le nombre de notes, et les post-its de l'écran de verrouillage.

Un PIN se devine plus facilement qu'un mot de passe : pour des notes sensibles, préférez un mot de passe long.

**Aucune collecte** : pas de compte, pas de statistiques, pas de publicité. Des données ne quittent le PC que lorsque vous l'utilisez : texte envoyé à une IA en ligne, recherche de mises à jour, téléchargement de l'IA intégrée et de la dictée (GitHub, Hugging Face). Les conditions d'utilisation et la politique de confidentialité se relisent dans Paramètres → Confidentialité.

### Où sont les données
Dans `%APPDATA%\com.natia.app\` :

| Élément | Contenu |
|---|---|
| `natia.db` | Base SQLite : notes, dossiers, versions, paramètres, clés API |
| `notes\` | Contenu des notes (chiffré si un mot de passe est actif) |
| `attachments\` | Images et fichiers joints (chiffrés de même) |
| `llm\` | Moteurs et modèles de l'IA intégrée et de la dictée, sans donnée personnelle |

Pour changer de PC, le plus simple est la sauvegarde ou l'export protégé.

## Développement

Prérequis : [Node.js](https://nodejs.org/) 20 ou plus, [Rust](https://www.rust-lang.org/tools/install) stable et [Git](https://git-scm.com/).

```bash
git clone https://github.com/Buntasam/NATIA.git
cd NATIA/fablenote
npm install
npm run tauri dev
```

Avant de proposer une modification :

```bash
npm run i18n:check     # textes traduits en anglais
npm test               # tests de l'interface (Vitest)
npm run build          # types et compilation
cd src-tauri && cargo test --no-default-features --lib
```

Ces vérifications tournent aussi sur GitHub à chaque push, avec un audit hebdomadaire des dépendances. Les installeurs sont compilés et signés pour les mises à jour par GitHub Actions à chaque tag `vX.Y.Z` (voir [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)).

Les captures de ce README se régénèrent avec `npm run screenshots` : l'app tourne dans Microsoft Edge avec des notes fictives ([scripts/screenshots](fablenote/scripts/screenshots)).

| Couche | Technologies |
|---|---|
| Interface | React 18, TypeScript, Tailwind CSS 3, Zustand |
| Éditeur | TipTap 3 (ProseMirror) |
| Application | Tauri 2, Rust |
| Données | SQLite (rusqlite), AES-256-GCM, Argon2id, coffre d'identifiants Windows |
| IA | llama.cpp, whisper.cpp, Ollama, API Claude, OpenAI, Gemini, Mistral |
| Tests | Vitest, cargo test, GitHub Actions |

L'architecture est décrite dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Contribuer

Les signalements de bugs et les idées sont les bienvenus dans les [issues](https://github.com/Buntasam/NATIA/issues). Pour proposer du code, voir [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

## Licence

NATIA est publié sous une **licence « code source consultable »** : le code est public, mais NATIA n'est pas un logiciel libre. Le texte complet est dans [LICENSE](LICENSE).

- ✅ Utiliser NATIA pour un usage personnel et non commercial
- ✅ Lire et étudier le code, le modifier pour votre usage personnel
- ✅ Forker le dépôt pour proposer vos améliorations via une pull request
- ❌ Toute utilisation commerciale sans accord
- ❌ Redistribuer NATIA ou une version modifiée ailleurs que sur ce dépôt, même gratuitement

Pour toute autre demande, ouvrez une [issue](https://github.com/Buntasam/NATIA/issues).
