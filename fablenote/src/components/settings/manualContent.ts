// Contenu du manuel (Paramètres → Manuel).
// Mise en forme dans le texte : `code` et **gras**.
// Toute URL de `links` doit être autorisée dans src-tauri/capabilities/default.json.

export type ManualBlock =
  | { p: string }
  | { steps: string[] }
  | { list: string[] }
  | { code: string }
  | { tip: string }
  | { warn: string }
  | { table: { head: string[]; rows: string[][] } }
  | { links: { label: string; url: string }[] };

export interface ManualTopic {
  title: string;
  blocks: ManualBlock[];
}

export interface ManualChapter {
  id: string;
  title: string;
  topics: ManualTopic[];
}

export const MANUAL: ManualChapter[] = [
  // ─── Prise en main ─────────────────────────────────────────────────────────
  {
    id: "start",
    title: "Prise en main",
    topics: [
      {
        title: "Créer et enregistrer une note",
        blocks: [
          { steps: [
            "Appuyez sur `Ctrl+N` (ou le bouton **Nouvelle note** de la barre latérale) pour créer une note.",
            "Tapez le titre en haut, puis le contenu en dessous.",
            "La note s'enregistre toute seule. Le mode se règle dans l'historique des versions (`Ctrl+Shift+H`) : automatique (1,5 s), équilibré (5 s) ou manuel. `Ctrl+S` enregistre à tout moment.",
          ] },
          { tip: "En fermant l'app, la note en cours est enregistrée avant de quitter." },
        ],
      },
      {
        title: "Ranger avec les dossiers et les tags",
        blocks: [
          { list: [
            "**Nouveau dossier** : bouton dossier en haut de la liste. Les dossiers peuvent être imbriqués.",
            "**Déplacer** : glissez une note ou un dossier sur un autre dossier.",
            "**Couleur** : clic droit sur un dossier ou une note.",
            "**Tags** : en bas de la note, champ « + ajouter un tag ». Cliquez sur un tag pour filtrer les notes.",
          ] },
        ],
      },
      {
        title: "Corbeille",
        blocks: [
          { p: "Une note ou un dossier supprimé va dans la corbeille (bouton en bas de la barre latérale). Vous pouvez le restaurer ou le supprimer définitivement. Juste après la suppression d'une note, « Annuler » en bas de la fenêtre la fait revenir." },
        ],
      },
      {
        title: "Plusieurs notes à la fois",
        blocks: [
          { list: [
            "`Ctrl+clic` sur une note l'ajoute à la sélection (avec la note ouverte) ; `Maj+clic` sélectionne toutes les notes entre deux.",
            "La barre qui apparaît en bas de la liste permet de **déplacer**, **épingler** ou **supprimer** toute la sélection ; glisser une note sélectionnée sur un dossier emmène les autres. `Échap` vide la sélection.",
            "Clic droit → **Dupliquer** : copie de la note (contenu, tags, dossier), ouverte aussitôt. Les fichiers joints restent ceux de la note d'origine.",
            "Glisser une note de la barre latérale dans une autre note y insère un lien `[[…]]`.",
          ] },
          { p: "**Au clavier** : `Ctrl+Shift+E` place le curseur dans la barre latérale. Puis `↑` `↓` (`Début`, `Fin`) pour passer d'une note ou d'un dossier à l'autre, `Entrée` pour ouvrir, `→` / `←` pour déplier ou replier un dossier, `Espace` pour sélectionner, `Maj+↑↓` pour étendre la sélection, `Suppr` pour mettre à la corbeille, `Maj+F10` pour le menu." },
        ],
      },
      {
        title: "Couleur d'accent",
        blocks: [
          { p: "Paramètres → Apparence → **Couleur d'accent** : la couleur des boutons, liens, citations, cases à cocher et de la sélection. « Celle du thème » (le premier rond) revient à la couleur prévue par le thème choisi." },
        ],
      },
      {
        title: "Langue de l'application",
        blocks: [
          { p: "Paramètres → Apparence → **Langue** : français ou anglais. Au premier lancement, NATIA prend la langue de Windows." },
          { p: "Les prompts IA par défaut changent aussi de langue. Les prompts que vous avez écrits vous-même ne sont pas modifiés, ni le contenu de vos notes." },
          { tip: "Pour des prompts (et donc des réponses) dans une autre langue que l'interface : Paramètres → Prompts → **Langue des prompts**, ou les petits drapeaux à côté de « Prompt système » dans le panneau IA (`Ctrl+Shift+A`)." },
        ],
      },
    ],
  },

  // ─── Éditeur ───────────────────────────────────────────────────────────────
  {
    id: "editor",
    title: "Éditeur",
    topics: [
      {
        title: "Dictée vocale",
        blocks: [
          { steps: [
            "Bouton **micro** en haut de la note. La première fois, choisissez un modèle à télécharger (Whisper Small conseillé, 264 Mo) : la dictée fonctionne ensuite **sur ce PC**, hors ligne, sans rien envoyer.",
            "Parlez, mettez en pause si besoin, puis **Arrêter et transcrire** : le texte arrive quelques secondes après (plus vite avec un petit modèle).",
            "**Insérer** le place dans la note ; **Reformater avec l'IA** corrige la ponctuation et structure le texte avant de l'insérer. **Réécouter** rejoue l'enregistrement.",
          ] },
          { tip: "La langue est celle de l'application. L'enregistrement n'est jamais gardé : le fichier temporaire est effacé après la transcription." },
        ],
      },
      {
        title: "Mode réunion",
        blocks: [
          { steps: [
            "`Ctrl+Shift+M` (ou l'icône **Mode réunion**, deux personnes, en haut de la barre latérale) ouvre le panneau en bas à droite. Donnez un titre si vous voulez, puis **Démarrer l'enregistrement**.",
            "La réunion est transcrite **au fil de l'eau, sur ce PC** (Whisper, le même modèle que la dictée) : le texte apparaît toutes les 30 secondes environ. **Pause** et **Reprendre** à tout moment ; vous pouvez continuer à utiliser NATIA pendant ce temps.",
            "**Terminer la réunion**, puis choisissez : **Créer la note avec le compte rendu** (l'IA rédige un résumé, les décisions et les tâches avec leurs échéances, suivis de la transcription complète) ou **Transcription seule**.",
          ] },
          { p: "La note est rangée avec le tag « réunion » ; les tâches du compte rendu apparaissent dans la vue Tâches (`Ctrl+Shift+T`) et au calendrier quand elles ont une échéance." },
          { tip: "Le son n'est jamais gardé, seule la transcription l'est. Le verrouillage automatique attend la fin de la réunion. Avec l'IA intégrée, rien ne quitte le PC ; avec une IA en ligne, seule la transcription lui est envoyée pour le compte rendu." },
        ],
      },
      {
        title: "Mise en forme",
        blocks: [
          { p: "La barre d'outils au-dessus de la note propose : titres, gras, italique, souligné, barré, surlignage, couleurs, listes, cases à cocher, citations, blocs de code, liens, images et tableaux." },
          { p: "**Sélectionnez du texte** : une petite barre apparaît juste au-dessus, avec gras, italique, souligné, barré, surligné, code, lien et titres H1 à H3. Elle marche aussi en mode focus, sans barre d'outils. Le nombre de mots sélectionnés s'affiche en bas de la note." },
          { p: "Le Markdown fonctionne aussi en tapant : `# ` pour un titre, `- ` pour une liste, `[ ] ` pour une case à cocher, `**texte**` pour du gras. Tapez `/` pour ouvrir le menu d'insertion (`/titre`, `/tableau`… filtre la liste) : `Tab` ou `↑` `↓` pour choisir, `Maj+Tab` pour remonter, `Entrée` pour valider. Même chose dans le menu `[[`." },
          { p: "**Encadrés** : `/` puis « Encadré » (info bleu, astuce vert, attention orange, danger rouge) encadre le paragraphe. Cliquez sur l'icône de l'encadré pour changer sa couleur. Ils deviennent des callouts Obsidian (`> [!info]`) à l'export Markdown, et inversement à l'import." },
          { tip: "Les images collées ou insérées sont réduites automatiquement (1600 px au maximum) pour que la base reste légère." },
        ],
      },
      {
        title: "Formules et diagrammes",
        blocks: [
          { list: [
            "**Formule dans le texte** : tapez `$$x^2$$` (le symbole dollar deux fois de chaque côté), ou `/` puis « Formule dans le texte ».",
            "**Formule centrée** : tapez `$$$\\sum_{i=1}^n i$$$` sur une ligne, ou `/` puis « Formule ».",
            "Cliquez sur une formule pour la modifier : l'aperçu se met à jour pendant la frappe, `Entrée` valide, `Maj+Entrée` va à la ligne, `Échap` annule. L'écriture est celle de LaTeX (`\\frac{a}{b}`, `\\sqrt{x}`, `\\alpha`…).",
            "**Diagramme** : `/` puis « Diagramme » insère un exemple de schéma **Mermaid** (flux, séquence, Gantt, camembert…). Modifiez le texte du bloc : le dessin se met à jour juste en dessous. Un bloc de code en langage `mermaid` fait la même chose.",
          ] },
          { tip: "À l'export Markdown, les formules deviennent `$…$` et `$$…$$`, les diagrammes des blocs ```mermaid : Obsidian et GitHub les affichent. L'import Markdown fait l'inverse." },
        ],
      },
      {
        title: "Liens entre notes (wikilinks)",
        blocks: [
          { steps: [
            "Tapez `[[` puis le titre d'une note, par exemple `[[Réunion lundi]]`.",
            "Cliquez sur le lien pour ouvrir la note.",
            "Le bouton « Liens et backlinks » en haut de la note montre les notes qui pointent vers elle.",
          ] },
        ],
      },
      {
        title: "Rappels",
        blocks: [
          { steps: [
            "Bouton « Insérer un rappel » de la barre d'outils.",
            "Écrivez le texte du rappel et choisissez la date et l'heure.",
            "À l'échéance, Windows affiche une notification. NATIA doit tourner, éventuellement rangée près de l'horloge (voir « Démarrage et fermeture »).",
          ] },
        ],
      },
      {
        title: "Post-its",
        blocks: [
          { list: [
            "**Dans une note** : bouton « Insérer un post-it » de la barre d'outils.",
            "**Sur l'écran de verrouillage** : bouton « Post-it » en bas à droite. Ils se déplacent, se redimensionnent par le coin en bas à droite et se masquent avec l'icône en forme d'œil.",
            "Le bouton Post-its de la barre latérale les affiche depuis l'app.",
          ] },
          { warn: "Les post-its de l'écran de verrouillage ne sont pas chiffrés : n'y mettez rien de confidentiel." },
        ],
      },
      {
        title: "Mode focus et recherche dans la note",
        blocks: [
          { list: [
            "**Mode focus** (`F11`) : bouton en haut de la note, plein écran sans barre latérale ni barre d'outils. `Échap` ou `F11` pour quitter.",
            "**Chercher / remplacer** dans la note : `Ctrl+F`.",
          ] },
        ],
      },
      {
        title: "Exporter une note",
        blocks: [
          { p: "Menu « Plus d'actions » (⋯) en haut de la note : export en Markdown, texte brut, HTML ou PDF. Pour le PDF, choisissez « Microsoft Print to PDF » dans la fenêtre d'impression." },
        ],
      },
      {
        title: "Partager une note protégée par mot de passe",
        blocks: [
          { steps: [
            "Menu « Plus d'actions » (⋯) → **Partager (protégé par mot de passe)…** (ou `Ctrl+Shift+P` puis « Partager »).",
            "Choisissez un mot de passe (8 caractères minimum), puis **Enregistrer le fichier**.",
            "Envoyez le fichier `.html` par mail ou messagerie, et le mot de passe par un autre moyen (SMS, appel).",
          ] },
          { p: "Le destinataire ouvre le fichier dans n'importe quel navigateur, sans NATIA, et tape le mot de passe. Sans lui, le fichier ne contient rien de lisible, pas même le titre (chiffrement AES-256)." },
          { tip: "Les fichiers joints ne sont pas inclus ; les images de la note, oui." },
        ],
      },
    ],
  },

  // ─── Navigation ────────────────────────────────────────────────────────────
  {
    id: "nav",
    title: "Recherche et navigation",
    topics: [
      {
        title: "Trouver une note",
        blocks: [
          { list: [
            "**Palette** `Ctrl+P` : tapez quelques lettres du titre ou du contenu, puis `Entrée`. Les commandes qui correspondent s'affichent sous les notes (thème, corbeille, verrouillage, synchroniser, partager…) ; `Ctrl+Shift+P` (ou `>`) n'affiche que les commandes.",
            "**Onglets** : chaque note ouverte prend un onglet au-dessus de l'éditeur. `Ctrl+Tab` / `Ctrl+Shift+Tab` pour passer de l'un à l'autre, `Ctrl+1…9` pour aller à un onglet, `Ctrl+W` ou clic du milieu pour fermer ; glissez un onglet pour le déplacer. Au clavier, sur un onglet : `←` `→` pour changer, `Suppr` pour fermer. Paramètres → Apparence pour les masquer.",
            "**Recherche globale** `Ctrl+Shift+F` : cherche dans les titres, le contenu et le texte des PDF joints, sans tenir compte des majuscules ni des accents.",
            "**Filtres** dans la palette `Ctrl+P`, mêlés au texte cherché : `#tag`, `dossier:Travail` (sous-dossiers compris, `dossier:\"Mes projets\"` avec des espaces), `@aujourdhui`, `@hier`, `@semaine`, `@mois`, `@annee` ou `@15j` (modifiées depuis). Exemple : `budget #client @mois`. Les filtres seuls listent les notes concernées, les plus récentes d'abord.",
            "`Alt+←` / `Alt+→` : note précédente / suivante.",
            "**Sommaire** `Ctrl+Shift+O` (ou l'icône de liste à côté du titre) : les titres de la note, à gauche ; un clic y amène, le titre de la section en cours est surligné.",
            "Une note rouverte reprend **là où vous l'aviez laissée** (défilement et curseur).",
          ] },
        ],
      },
      {
        title: "Les vues",
        blocks: [
          { list: [
            "**Vue d'ensemble** (petit bouton sous la liste des notes) : carte de tous les dossiers et notes.",
            "**Graphe des liens** `Ctrl+Shift+G` (bouton **Graphe** sous la liste des notes) : chaque note reliée par `[[…]]` devient un point, de la couleur de son dossier, d'autant plus gros qu'elle a de liens. Molette pour zoomer, glisser pour déplacer, clic pour ouvrir la note. **Autour de la note ouverte** n'affiche que ses voisines (distance 1 à 3) ; **Notes sans lien** ajoute les notes isolées ; le champ de recherche trouve une note dans le graphe (`Entrée` l'ouvre).",
            "**Graphe de la mémoire IA** (Paramètres → Mémoire IA → **Ouvrir le graphe**) : la mémoire de l'IA en réseau de nœuds.",
            "**Calendrier** : les notes par date de modification.",
          ] },
        ],
      },
      {
        title: "Note du jour et tâches",
        blocks: [
          { p: "**Capture rapide** `Ctrl+Alt+N`, depuis n'importe quelle application (même NATIA réduite près de l'horloge) : une petite fenêtre s'ouvre. Tapez une idée, `Entrée` : c'est une nouvelle note (la première ligne devient le titre). `Tab` passe en mode **Tâche** : elle va dans la note « Tâches ». `Échap` ferme. NATIA doit être déverrouillée." },
          { list: [
            "**Note du jour** `Ctrl+D` (ou le calendrier à côté de « Nouvelle note ») : ouvre la note d'aujourd'hui, titrée par la date (« 2026-11-10 ») et rangée dans le dossier **Journal**. Elle est créée la première fois.",
            "**Tâches** `Ctrl+Shift+T` (ou l'icône de liste cochée en haut de la barre latérale) : toutes les cases à cocher de toutes vos notes, regroupées par note. Filtrez **À faire** / **Faites**, cherchez, cochez directement, ou cliquez sur le nom d'une note pour l'ouvrir. Pour **créer une tâche**, tapez-la dans le champ du haut puis `Entrée` : elle va dans la note « Tâches » (créée au besoin), la note du jour ou la note choisie à côté.",
            "**Échéance** : écrivez `@demain`, `@vendredi`, `@15/11` dans la tâche (ou choisissez une date à côté) ; elle devient « 📅 2026-11-15 ». Dans une note, écrivez directement `📅 2026-11-15` ou `@2026-11-15`. **Par échéance** regroupe les tâches en retard, du jour, de la semaine ; le calendrier les montre (point vert) et une notification Windows rappelle celles du jour.",
            "**Tâches récurrentes** : `@chaque lundi`, `@tous les jours`, `@toutes les 2 semaines`, `@chaque mois`, `@chaque année` (ou `@every monday`…) deviennent « 🔁 chaque lundi » avec une première échéance. En cochant la tâche (dans la vue ou dans la note), la suivante est ajoutée juste en dessous avec sa nouvelle date.",
            "**Tableau** : colonnes En retard, Aujourd'hui, À venir, Sans échéance et Faites. Glissez une tâche dans une colonne pour changer son échéance (ou la cocher en la mettant dans « Faites »).",
          ] },
        ],
      },
      {
        title: "Capture web (Chrome et Edge)",
        blocks: [
          { steps: [
            "Paramètres → Application → **Capture web** → **Connecter au navigateur**.",
            "Dans Chrome ou Edge, ouvrez `chrome://extensions` (ou `edge://extensions`), activez le **Mode développeur**, puis **Charger l'extension non empaquetée** et choisissez le dossier indiqué par **Ouvrir le dossier de l'extension**.",
            "Épinglez l'icône NATIA dans la barre du navigateur.",
          ] },
          { p: "Ensuite, un clic sur l'icône (ou `Alt+Maj+N`) envoie la **page**, le **texte sélectionné** ou un **lien** dans NATIA : une note est créée avec le tag « web », la source et la date. Le clic droit propose les mêmes choix. Si NATIA est verrouillée, la page attend le déverrouillage." },
          { tip: "La page passe directement du navigateur à NATIA, sans internet. Les scripts et les images ne sont pas repris. **Déconnecter** retire le lien avec le navigateur ; supprimez aussi l'extension dans le navigateur." },
        ],
      },
      {
        title: "Notes liées et tags suggérés",
        blocks: [
          { p: "Le bouton **Liens** (en haut de la note) affiche les **notes liées** : celles qui parlent de la même chose, même sans lien `[[…]]`. Avec la recherche intelligente installée, NATIA les trouve par le sens ; sinon par les mots en commun." },
          { p: "Sous la note, à côté des tags, NATIA **suggère des tags** : ceux des notes proches et les tags déjà utilisés dont le nom apparaît dans la note. Cliquez sur « + tag » pour l'ajouter." },
        ],
      },
      {
        title: "Historique des versions",
        blocks: [
          { p: "`Ctrl+Shift+H` ouvre l'historique : comparez deux versions ou restaurez-en une. Les enregistrements automatiques sont regroupés par tranches de 5 minutes, et chaque note garde jusqu'à 200 versions." },
        ],
      },
      {
        title: "Raccourcis clavier",
        blocks: [
          { table: { head: ["Raccourci", "Action"], rows: [
            ["Ctrl+N", "Nouvelle note"],
            ["Ctrl+D", "Note du jour"],
            ["Ctrl+Alt+N", "Capture rapide (depuis n'importe où)"],
            ["Ctrl+Shift+T", "Tâches"],
            ["Ctrl+Shift+M", "Mode réunion"],
            ["Ctrl+Shift+G", "Graphe des liens"],
            ["Ctrl+Shift+O", "Sommaire de la note"],
            ["Ctrl+Shift+E", "Aller dans la barre latérale"],
            ["Ctrl+P", "Palette (notes et commandes)"],
            ["Ctrl+Shift+P", "Commandes"],
            ["Ctrl+Tab", "Onglet suivant"],
            ["Ctrl+W", "Fermer l'onglet"],
            ["F11", "Mode focus (plein écran)"],
            ["Ctrl+L", "Verrouiller"],
            ["Ctrl+F", "Chercher dans la note"],
            ["Ctrl+Shift+F", "Recherche globale"],
            ["Ctrl+,", "Paramètres"],
            ["Ctrl+Shift+A", "Panneau IA"],
            ["Ctrl+Shift+H", "Historique des versions"],
            ["Ctrl+/", "Liste des raccourcis"],
            ["Échap", "Fermer le panneau / quitter le mode focus"],
          ] } },
        ],
      },
    ],
  },

  // ─── Choisir une IA ────────────────────────────────────────────────────────
  {
    id: "ai-choice",
    title: "IA : quelle solution choisir ?",
    topics: [
      {
        title: "Comparatif",
        blocks: [
          { table: { head: ["Solution", "Coût", "Confidentialité", "Il faut"], rows: [
            ["IA intégrée (recommandée)", "Gratuit", "Rien ne quitte le PC", "Un modèle au choix, 0,8 à 7 Go à télécharger"],
            ["Ollama (local)", "Gratuit", "Rien ne quitte le PC", "Installer Ollama à part"],
            ["Claude, OpenAI, Gemini, Mistral (API)", "Payant à l'usage (Gemini et Mistral ont une offre gratuite limitée)", "Le texte est envoyé au fournisseur", "Une clé API"],
            ["Claude Code CLI", "Inclus dans un abonnement Claude", "Le texte est envoyé à Anthropic", "Node.js et un abonnement"],
          ] } },
          { tip: "Pour des notes sensibles, utilisez l'IA intégrée (ou Ollama). Pour la meilleure qualité de réponse, une API en ligne." },
        ],
      },
    ],
  },

  // ─── IA intégrée ───────────────────────────────────────────────────────────
  {
    id: "local-ai",
    title: "IA intégrée (recommandée)",
    topics: [
      {
        title: "Installer : choisir son modèle",
        blocks: [
          { steps: [
            "Paramètres → Intelligence artificielle → IA intégrée : la liste des modèles s'affiche, avec le badge **Recommandé pour ce PC** sur celui qui convient à votre RAM et à votre carte graphique.",
            "Cliquez sur **Télécharger** à côté du modèle de votre choix. Rien n'est téléchargé avant ce clic ; le moteur llama.cpp (33 Mo) vient avec le premier modèle.",
            "Une fois terminé, ce modèle devient l'IA de NATIA : ouvrez le panneau IA (`Ctrl+Shift+A`) pour l'essayer.",
          ] },
          { p: "Tout tourne sur votre PC : aucun texte n'est envoyé sur internet. La connexion ne sert qu'au téléchargement, une seule fois." },
          { tip: "Le premier message charge le modèle en mémoire : quelques secondes avec une carte graphique, jusqu'à une minute sans." },
        ],
      },
      {
        title: "Choisir un autre modèle",
        blocks: [
          { p: "Dans la même section, chaque modèle peut être téléchargé, utilisé ou supprimé. Le badge « Recommandé pour ce PC » tient compte de votre RAM et de votre carte graphique." },
          { table: { head: ["Modèle", "Taille", "Pour"], rows: [
            ["Gemma 3 1B", "0,8 Go", "PC modeste (8 Go de RAM)"],
            ["Gemma 3 4B", "2,5 Go", "16 Go de RAM ou petite carte graphique"],
            ["Phi-4 mini", "2,5 Go", "Alternative à Gemma 3 4B"],
            ["Mistral 7B", "4,4 Go", "Carte graphique de 6 Go ou plus"],
            ["Gemma 3 12B", "7,3 Go", "Carte graphique de 10 Go ou plus"],
          ] } },
        ],
      },
      {
        title: "Ajouter vos propres modèles",
        blocks: [
          { steps: [
            "Téléchargez un modèle au format **.gguf**, par exemple sur Hugging Face (lien « Trouver des modèles sur Hugging Face » dans les paramètres). Prenez une version « Instruct » ou « Chat », de préférence quantifiée en **Q4_K_M**.",
            "Paramètres → Intelligence artificielle → **Mes modèles** → **Ajouter des modèles (.gguf)…** : choisissez un ou plusieurs fichiers.",
            "Cliquez sur **Utiliser**, ou choisissez-le dans la liste des modèles du panneau IA.",
          ] },
          { list: [
            "Le fichier n'est pas copié : NATIA retient son emplacement. S'il est déplacé, ajoutez-le à nouveau.",
            "**Retirer** l'enlève de la liste sans supprimer le fichier.",
            "Choisissez un modèle plus petit que la mémoire de votre carte graphique (ou que la moitié de votre RAM), sinon il sera lent ou ne démarrera pas.",
          ] },
          { tip: "Ces modèles ne sont pas vérifiés par NATIA : prenez-les chez des auteurs connus (ggml-org, bartowski, unsloth, lmstudio-community…)." },
        ],
      },
      {
        title: "Sécurité et place sur le disque",
        blocks: [
          { list: [
            "Le moteur et les modèles viennent uniquement de leurs sources officielles (GitHub de llama.cpp, Hugging Face) et sont vérifiés par leur empreinte avant d'être utilisés.",
            "Le moteur n'est joignable que depuis ce PC, avec une clé secrète changée à chaque démarrage, et s'arrête avec NATIA.",
            "Les fichiers sont dans `%APPDATA%\\com.natia.app\\llm`. Supprimez un modèle depuis les paramètres pour libérer la place.",
          ] },
        ],
      },
    ],
  },

  // ─── Ollama ────────────────────────────────────────────────────────────────
  {
    id: "ollama",
    title: "Ollama (alternative locale)",
    topics: [
      {
        title: "1. Installer Ollama",
        blocks: [
          { steps: [
            "Téléchargez Ollama pour Windows sur le site officiel.",
            "Lancez `OllamaSetup.exe` et suivez l'installation.",
            "Ollama démarre tout seul : une icône de lama apparaît près de l'horloge Windows.",
            "Pour vérifier, ouvrez un terminal (touche Windows, tapez `cmd`) et tapez :",
          ] },
          { code: "ollama --version" },
          { links: [{ label: "Télécharger Ollama", url: "https://ollama.com/download" }] },
        ],
      },
      {
        title: "2. Choisir un modèle adapté à votre PC",
        blocks: [
          { p: "Un modèle trop gros pour la machine peut mettre plusieurs minutes à répondre, ou ne pas démarrer. Pour connaître votre RAM : `Ctrl+Shift+Échap` → Performances → Mémoire. Pour la carte graphique : même onglet, GPU." },
          { table: { head: ["Votre PC", "Modèles conseillés", "Taille"], rows: [
            ["8 Go de RAM, sans carte graphique", "gemma3:1b, qwen2.5:1.5b", "≈ 1 Go"],
            ["16 Go de RAM", "phi4-mini, llama3.2:3b, gemma3:4b", "2 à 3 Go"],
            ["Carte graphique avec 8 Go de mémoire vidéo ou plus", "mistral, llama3.1:8b", "4 à 5 Go"],
          ] } },
          { links: [{ label: "Bibliothèque des modèles", url: "https://ollama.com/library" }] },
        ],
      },
      {
        title: "3. Télécharger le modèle",
        blocks: [
          { p: "Deux façons de faire :" },
          { list: [
            "**Depuis NATIA** : panneau IA (`Ctrl+Shift+A`) → Ollama → bouton **+** à côté du choix du modèle, tapez le nom (par exemple `gemma3:1b`) et lancez le téléchargement.",
            "**Depuis un terminal** :",
          ] },
          { code: "ollama pull gemma3:1b" },
          { p: "Pour voir les modèles installés : `ollama list`. Pour en supprimer un : `ollama rm nom-du-modèle`." },
        ],
      },
      {
        title: "4. Configurer NATIA",
        blocks: [
          { steps: [
            "Paramètres → Intelligence artificielle → Fournisseur : **Ollama**.",
            "URL du serveur : laissez `http://localhost:11434`.",
            "Modèle par défaut : le nom du modèle téléchargé, par exemple `gemma3:1b`.",
            "Cliquez sur **Sauvegarder**, puis ouvrez le panneau IA pour tester.",
          ] },
        ],
      },
      {
        title: "Problèmes fréquents",
        blocks: [
          { list: [
            "**« Connexion refusée » ou aucun modèle listé** : Ollama n'est pas lancé. Démarrez-le depuis le menu Démarrer, puis cliquez sur le bouton Rafraîchir du panneau IA.",
            "**Réponses très lentes** : prenez un modèle plus petit (voir le tableau).",
            "**« model not found »** : le nom dans NATIA doit être exactement celui donné par `ollama list`.",
            "**Place sur le disque** : les modèles sont dans `C:\\Users\\<vous>\\.ollama\\models`. Supprimez ceux qui ne servent plus avec `ollama rm`.",
          ] },
        ],
      },
    ],
  },

  // ─── API en ligne ──────────────────────────────────────────────────────────
  {
    id: "api",
    title: "IA en ligne (clés API)",
    topics: [
      {
        title: "1. Obtenir une clé API",
        blocks: [
          { steps: [
            "Créez un compte chez le fournisseur choisi.",
            "Ajoutez un moyen de paiement ou du crédit si le fournisseur le demande (Claude et OpenAI le demandent).",
            "Créez une clé API et copiez-la tout de suite : elle n'est souvent affichée qu'une fois.",
          ] },
          { links: [
            { label: "Claude (Anthropic)", url: "https://console.anthropic.com/settings/keys" },
            { label: "OpenAI", url: "https://platform.openai.com/api-keys" },
            { label: "Gemini (Google)", url: "https://aistudio.google.com/apikey" },
            { label: "Mistral", url: "https://console.mistral.ai/api-keys" },
          ] },
          { warn: "Une clé API donne accès à votre compte payant : ne la partagez pas. Fixez une limite de dépenses dans la console du fournisseur." },
        ],
      },
      {
        title: "2. Ajouter la clé dans NATIA",
        blocks: [
          { steps: [
            "Paramètres → Intelligence artificielle → **Clés API & connexions**.",
            "Ajoutez une connexion : nom, fournisseur, clé, couleur et modèle.",
            "Dans le panneau IA, choisissez la connexion dans le sélecteur, puis cliquez sur **Tester** pour vérifier la clé.",
          ] },
          { p: "Vous pouvez enregistrer plusieurs clés (par exemple une perso et une pro) et passer de l'une à l'autre. Les clés sont rangées dans le coffre d'identifiants Windows." },
          { tip: "Un bandeau « IA en ligne » rappelle quand le texte de vos notes part chez un fournisseur extérieur." },
        ],
      },
    ],
  },

  // ─── Claude Code CLI ───────────────────────────────────────────────────────
  {
    id: "cli",
    title: "Claude Code CLI (abonnement Claude)",
    topics: [
      {
        title: "Installer et connecter",
        blocks: [
          { p: "Avec un abonnement Claude (Pro ou Max), NATIA peut utiliser Claude sans clé API, via l'outil en ligne de commande Claude Code." },
          { steps: [
            "Installez Node.js (version LTS) depuis le site officiel.",
            "Ouvrez un terminal et installez Claude Code :",
          ] },
          { code: "npm install -g @anthropic-ai/claude-code" },
          { steps: [
            "Lancez `claude` dans le terminal et connectez-vous à votre compte Claude.",
            "Dans NATIA : Paramètres → Intelligence artificielle → Fournisseur : **Claude CLI**, puis **Vérifier l'installation**.",
          ] },
          { links: [{ label: "Télécharger Node.js", url: "https://nodejs.org/" }] },
          { tip: "Si la vérification échoue juste après l'installation, redémarrez NATIA pour qu'il trouve la commande `claude`." },
        ],
      },
    ],
  },

  // ─── Utiliser l'IA ─────────────────────────────────────────────────────────
  {
    id: "ai-use",
    title: "Utiliser l'IA dans NATIA",
    topics: [
      {
        title: "Le panneau IA",
        blocks: [
          { p: "`Ctrl+Shift+A` ou le bouton IA en haut de la note. Les opérations s'appliquent à la note ouverte :" },
          { list: [
            "**Corriger** : orthographe et grammaire, avec les changements surlignés avant d'appliquer.",
            "**Résumer**, **Renommer** (donne un titre à la note), **Trier toutes les notes** (propose un dossier pour chaque note).",
            "**Proposer des tags** (de préférence parmi vos tags existants) et **Extraire les tâches** (les actions écrites dans le texte, avec leur échéance) : cochez ce que vous gardez, puis ajoutez-le à la note.",
            "**Traduire**, **Formaliser** (reformule en email), **Continuer** le texte.",
          ] },
        ],
      },
      {
        title: "Conversation",
        blocks: [
          { p: "Discutez avec l'IA en lui donnant la note ouverte comme contexte. L'historique de conversation se règle dans Paramètres → Intelligence artificielle." },
          { p: "Les conversations sont enregistrées (chiffrées si un mot de passe est actif) et listées à droite du chat : cliquez sur l'une d'elles pour la reprendre, sur le crayon (ou double-clic) pour la renommer, sur la corbeille (deux fois) pour la supprimer, et sur **Nouvelle** pour en commencer une autre. Le champ **Chercher** filtre les conversations par leur contenu. En ouvrant une note, sa dernière conversation est reprise." },
          { p: "Le bouton à côté de **Nouvelle** insère toute la conversation dans la note ouverte." },
        ],
      },
      {
        title: "Joindre des fichiers",
        blocks: [
          { steps: [
            "Dans une note, cliquez sur le **trombone** de la barre d'outils et choisissez un ou plusieurs fichiers (100 Mo maximum chacun), ou **glissez-les** directement dans la note. Une image glissée s'affiche dans la note.",
            "Une pastille « 📎 nom du fichier » apparaît dans la note : cliquez dessus pour l'ouvrir avec son application.",
          ] },
          { p: "**Fichiers liés** (trombone en bas de la barre latérale) liste tous les fichiers joints : recherche, ouverture, **Enregistrer sous…**, suppression et accès à la note." },
          { p: "Le texte des **PDF** (et des fichiers texte) joints est lu par NATIA : la recherche trouve la note qui contient le fichier, avec un extrait « 📎 nom du fichier »." },
          { p: "Les **images** (photo d'un tableau, capture d'écran) et les **PDF scannés** sont lus par l'OCR intégré à Windows : leur texte est cherchable aussi, sans rien télécharger. Les langues reconnues sont celles installées dans Windows (Paramètres → Heure et langue)." },
          { p: "Les fichiers sont rangés avec vos notes, chiffrés si un mot de passe est actif, et inclus dans les exports, sauvegardes et la synchronisation. Supprimer définitivement une note supprime ses fichiers." },
          { p: "Les **images** collées ou glissées dans une note sont rangées de la même façon (chiffrées, à part du texte) sans apparaître dans « Fichiers liés » : la note reste légère et leur texte est cherchable. Les exports (HTML, Markdown, partage, sauvegarde) les remettent dans la page." },
        ],
      },
      {
        title: "Interroger toutes ses notes",
        blocks: [
          { steps: [
            "Ouvrez la conversation (`Ctrl+Shift+A`, puis **Conversation**).",
            "Au début d'une conversation, choisissez **Toutes mes notes** au lieu de la note ouverte.",
            "Posez votre question, par exemple « Qu'ai-je décidé pour le projet Orion ? ».",
          ] },
          { p: "NATIA cherche sur ce PC les notes qui contiennent les mots de la question, en donne des extraits à l'IA, et affiche sous la réponse les **notes utilisées** : cliquez sur l'une d'elles pour l'ouvrir. Le texte des **PDF joints** est pris en compte aussi." },
          { tip: "Avec l'IA intégrée ou Ollama, rien ne quitte votre PC. Avec une IA en ligne, les extraits des notes trouvées lui sont envoyés." },
          { p: "**Recherche intelligente** (Paramètres → Intelligence artificielle, sous les modèles, 0,6 Go) : NATIA trouve aussi les notes qui parlent du sujet avec d'autres mots. La première question lit toutes vos notes (« Lecture de vos notes… »), les suivantes seulement celles qui ont changé. Tout reste sur ce PC, chiffré si un mot de passe est actif." },
        ],
      },
      {
        title: "Mémoire IA",
        blocks: [
          { p: "Des informations que l'IA garde d'une conversation à l'autre (vos préférences, vos projets…). Gérez-les dans Paramètres → Mémoire IA, ou dans le graphe (même section, **Ouvrir le graphe**)." },
        ],
      },
      {
        title: "Régler les réponses",
        blocks: [
          { list: [
            "**Température** : bas = réponses précises et constantes, haut = plus créatives.",
            "**Consommation de tokens** (Éco → Maxi) : la longueur des réponses. Éco coûte moins cher avec une API payante.",
            "**Prompts** : modifiez les instructions de chaque opération dans Paramètres → Prompts. Les prompts par défaut suivent la langue des prompts (celle de l'application, sauf choix contraire).",
          ] },
        ],
      },
    ],
  },

  // ─── Sécurité ──────────────────────────────────────────────────────────────
  {
    id: "security",
    title: "Sécurité et mot de passe",
    topics: [
      {
        title: "Activer le mot de passe",
        blocks: [
          { steps: [
            "Paramètres → Sécurité → **Activer**.",
            "Choisissez un mot de passe (conseillé) ou un code PIN. L'indicateur montre sa solidité.",
            "Notez la **clé de récupération** affichée : elle ne sera plus jamais montrée.",
          ] },
          { p: "Toutes les données personnelles sont alors chiffrées (AES-256) : notes, titres, dossiers, tags, versions, paramètres, clés API et mémoire IA. Le mot de passe ne fonctionne que sur ce PC et cette session Windows." },
        ],
      },
      {
        title: "Clé de récupération",
        blocks: [
          { p: "Elle permet de rouvrir les notes si vous oubliez le mot de passe, réinstallez Windows ou changez de PC." },
          { steps: [
            "Sur l'écran de verrouillage : **Mot de passe oublié ou nouveau PC ?**",
            "Saisissez la clé (majuscules, tirets et espaces facultatifs).",
            "Choisissez un nouveau mot de passe.",
          ] },
          { p: "Clé perdue ? Paramètres → Sécurité → **Nouvelle clé** en crée une autre ; l'ancienne ne marche plus." },
          { warn: "Gardez-la hors de NATIA (papier, gestionnaire de mots de passe). Sans mot de passe ni clé de récupération, les notes sont perdues." },
        ],
      },
      {
        title: "Verrouillage",
        blocks: [
          { list: [
            "**Automatique** après inactivité (réglable), quand Windows se verrouille (`Windows+L`) ou quand le PC sort de veille.",
            "**Manuel** : cadenas en haut de la barre latérale, `Ctrl+L`, ou « Verrouiller » dans le menu de l'icône près de l'horloge.",
            "**Erreurs** : après 4 essais ratés, l'app bloque de plus en plus longtemps (30 s, 1 min… jusqu'à 24 h), même après un redémarrage.",
          ] },
        ],
      },
      {
        title: "Réinitialiser l'app",
        blocks: [
          { p: "« Réinitialiser l'app » (écran de verrouillage ou Paramètres → Données) efface toutes les notes, paramètres et clés pour repartir de zéro." },
          { warn: "Irréversible. Essayez d'abord la clé de récupération." },
        ],
      },
    ],
  },

  // ─── Sauvegarde ────────────────────────────────────────────────────────────
  {
    id: "backup",
    title: "Sauvegarde et changement de PC",
    topics: [
      {
        title: "Exporter",
        blocks: [
          { p: "Paramètres → Données → Export. Trois formats :" },
          { table: { head: ["Format", "Protection", "S'ouvre avec"], rows: [
            ["ZIP classique", "Aucune, notes en clair", "Windows"],
            ["Protégé AES-256", "Mot de passe, chiffrement fort", "7-Zip"],
            ["Compatible Windows", "Mot de passe, chiffrement faible", "Windows"],
          ] } },
          { links: [{ label: "Télécharger 7-Zip", url: "https://www.7-zip.org/" }] },
          { tip: "Activez le rappel hebdomadaire (Paramètres → Données) pour ne pas oublier." },
        ],
      },
      {
        title: "Synchroniser plusieurs PC",
        blocks: [
          { steps: [
            "Sur le premier PC : Paramètres → Données → **Synchronisation entre plusieurs PC** : activez l'interrupteur.",
            "Cliquez sur **OneDrive**, **Dropbox** ou **Google Drive** (l'application doit être installée et connectée à votre compte) : NATIA crée un dossier « NATIA-sync » dedans. Ou **Choisir…** un autre dossier, par exemple sur une clé USB.",
            "Choisissez un **mot de passe de synchronisation** (8 caractères minimum), puis **Enregistrer**.",
            "Sur l'autre PC : même application cloud (même compte) ou même dossier, et même mot de passe.",
          ] },
          { p: "NATIA synchronise à l'ouverture, toutes les 5 minutes et quand vous revenez sur la fenêtre (**Synchroniser maintenant** pour forcer). Notes, dossiers, tags, corbeille et fichiers joints suivent." },
          { p: "Le **nuage** en haut de la barre latérale montre l'état : vert = à jour (survolez-le pour l'heure de la dernière synchro), flèches qui tournent = en cours, rouge = erreur. Cliquez dessus pour synchroniser." },
          { tip: "Si une note a été modifiée sur les deux PC entre deux synchronisations, la version la plus récente est gardée et l'autre devient une note « (conflit …) ». Rien n'est perdu ; chaque note reçue garde aussi une version dans l'historique." },
          { p: "Un **nuage orange avec un nombre** apparaît alors à côté du nuage de synchronisation : cliquez dessus pour voir les conflits. **Comparer** affiche les deux versions côte à côte ; **Garder la version actuelle** ou **Garder la copie** règle le conflit, l'autre version va dans la corbeille." },
          { warn: "Tout le dossier partagé est chiffré avec le mot de passe de synchronisation : sans lui, ses notes sont illisibles, même pour vous. Notez-le." },
        ],
      },
      {
        title: "Sauvegarde automatique",
        blocks: [
          { steps: [
            "Paramètres → Données → **Sauvegarde automatique** : activez l'interrupteur.",
            "**Choisir…** : le dossier des sauvegardes (OneDrive, clé USB, disque externe…).",
            "Choisissez la fréquence (chaque jour ou chaque semaine) et le nombre de sauvegardes gardées, puis **Enregistrer**.",
          ] },
          { p: "NATIA écrit une archive `NATIA-sauvegarde-date.zip` au démarrage quand la précédente est assez ancienne, et supprime les plus anciennes au-delà du nombre choisi. **Sauvegarder maintenant** en fait une tout de suite." },
          { warn: "Si vos notes sont protégées par un mot de passe, les sauvegardes doivent l'être aussi (AES-256). Notez ce mot de passe : sans lui, les archives ne s'ouvrent pas." },
          { p: "Pour restaurer : Paramètres → Données → **Importer**, puis choisissez l'archive." },
        ],
      },
      {
        title: "Importer",
        blocks: [
          { p: "Paramètres → Données → Importer : choisissez un export NATIA (n'importe lequel des trois formats). Les notes déjà présentes ne sont pas dupliquées." },
        ],
      },
      {
        title: "Passer sur un nouveau PC",
        blocks: [
          { steps: [
            "Sur l'ancien PC : faites un export protégé AES-256.",
            "Sur le nouveau PC : installez NATIA, puis Paramètres → Données → Importer.",
            "Réactivez le mot de passe et notez la nouvelle clé de récupération.",
          ] },
          { p: "Autre solution : copier le dossier `%APPDATA%\\com.natia.app`. Sur le nouveau PC, il s'ouvre avec la clé de récupération." },
        ],
      },
    ],
  },

  // ─── Mises à jour et aide ──────────────────────────────────────────────────
  {
    id: "help",
    title: "Démarrage, mises à jour et aide",
    topics: [
      {
        title: "Démarrage et fermeture",
        blocks: [
          { list: [
            "**Fermer la fenêtre** range NATIA près de l'horloge Windows : elle continue de tourner et les rappels sonnent toujours. Cliquez sur l'icône pour retrouver la fenêtre.",
            "**Pour quitter vraiment** : clic droit sur l'icône → **Quitter**.",
            "Paramètres → Application → **Démarrage et fermeture** : désactivez ce comportement, ou lancez NATIA au démarrage de Windows.",
            "Ouvrir NATIA une deuxième fois ramène la fenêtre déjà ouverte.",
          ] },
        ],
      },
      {
        title: "Mises à jour",
        blocks: [
          { p: "Au démarrage, une fenêtre propose la nouvelle version : **Mettre à jour** l'installe (la note en cours est enregistrée, puis NATIA redémarre), **Plus tard** la reporte au prochain lancement. Paramètres → Application pour désactiver la recherche ou vérifier à la main. Vos notes sont conservées." },
        ],
      },
      {
        title: "Guide de démarrage",
        blocks: [
          { p: "Au premier lancement (et après une réinitialisation), un assistant règle tout en quelques clics, sans passer par les paramètres : langue et conditions, thème et couleur d'accent, IA (intégrée, avec le modèle de votre choix, ou clé API, avec un test), mot de passe, sauvegarde automatique (OneDrive proposé s'il est installé). Seules les conditions sont obligatoires ; le reste peut attendre. Il se termine par une **note de bienvenue** à cocher pour découvrir l'essentiel. Paramètres → Application → **Revoir le guide** pour le rouvrir." },
          { p: "Tant qu'aucune IA n'est prête, le panneau IA propose aussi la **liste des modèles** à télécharger." },
        ],
      },
      {
        title: "Signaler un bug ou proposer une idée",
        blocks: [
          { p: "Paramètres → Application : liens vers les issues (bugs) et les discussions (idées, questions) du projet sur GitHub. Indiquez la version de NATIA, celle de Windows et les étapes pour reproduire le problème." },
        ],
      },
    ],
  },
];
