# Logos NATIA

| Fichier | Usage |
|---|---|
| `natia-app-icon-black.svg` | Source de l'icône de l'application (`npx tauri icon brand/natia-app-icon-black.svg -o src-tauri/icons`, puis ne garder que les fichiers listés dans `tauri.conf.json` et `icon.png`) |
| `natia-app-icon-white.svg` | Variante claire de l'icône |
| `natia-app-icon-small.svg` | Petits formats (16 à 40 px) : sans l'anneau, qui ne ferait plus qu'un pixel flou, lettres agrandies. Dans `icon.ico`, les tailles 16, 20, 24, 30, 32, 36 et 40 viennent de ce fichier, 48, 64 et 256 de l'icône complète. Sert aussi de `32x32.png` (zone de notification). La fenêtre charge ces images selon la mise à l'échelle de l'écran (`src-tauri/src/window_icon.rs`) |

Dans l'interface, les logos sont des composants React en `currentColor` (`src/components/Brand.tsx`) : ils prennent la couleur du texte, donc noirs en thème clair et blancs en thème sombre.

- `NatiaSymbol` (sans anneau jusqu'à 24 px) : barre de titre, écran de verrouillage, écran d'accueil (sans note ouverte), capture rapide, démarrage rapide
- `NatiaLockup` : symbole + nom côte à côte (plus affiché dans l'app : le nom figure déjà dans la barre de titre)
- `NatiaWordmark` : écran de démarrage, fenêtre de fermeture
- `NatiaAnimated` : `intro` à chaque lancement et dans l'assistant de bienvenue, `loader` pendant l'enregistrement à la fermeture

Les animations sont dans `src/index.css` (classes `natia-*`) et sont coupées si Windows demande de réduire les animations. L'intro se joue en entier à chaque lancement, même si l'app est prête avant ; si Windows réduit les animations, le logo fixe s'affiche un court instant.

Le point du « i » est posé sur l'anneau, juste au-dessus du « i » (x = 82, à −60° sur l'orbite) ; dans l'animation, le satellite fait le tour et vient s'y arrêter.
