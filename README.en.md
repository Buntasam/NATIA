<div align="center">

<img src="fablenote/src-tauri/icons/128x128.png" width="96" alt="NATIA logo" />

# NATIA

**Your notes, on your PC. Encrypted, fast, with an AI that never leaves your machine.**

[![Latest release](https://img.shields.io/github/v/release/Buntasam/NATIA?label=version&color=d97757)](https://github.com/Buntasam/NATIA/releases/latest)
![Windows 10 and 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078d4)
[![License](https://img.shields.io/badge/license-source%20available-645c52)](LICENSE)

[Français](README.md) · **English**

🇫🇷 Made in France

<img src="docs/screenshots/editor-dark.en.png" alt="NATIA: a meeting note open, with the folder sidebar and tabs" width="900" />

</div>

---

NATIA is a note-taking app for **Windows**. Everything is stored on your PC, with no account and no subscription. It has a rich editor, tasks with due dates, an AI that can run fully offline, voice dictation, and encryption for all your data.

- **Local first.** No data leaves your PC unless you choose an online AI.
- **Encrypted.** With a password, notes, titles, tags, attachments and settings are encrypted with AES-256-GCM.
- **Built-in AI.** A model you choose, installed on your PC, answers without an Internet connection. Claude, OpenAI, Gemini, Mistral and Ollama are also available.
- **Keyboard-friendly.** There is a `Ctrl+P` palette, a `/` menu and `[[…]]` links, and most actions have a shortcut.

## Screenshots

| | |
|---|---|
| <img src="docs/screenshots/start.en.png" alt="Start screen: reopen the last note or create one" /> | <img src="docs/screenshots/tasks-board.en.png" alt="Tasks from every note on a board: overdue, today, upcoming, done" /> |
| **Pick up where you left off.** At launch, reopen the last note (`Enter`) or start from a blank page. | **All your tasks**, from every note, as a list or a board. Drag a card to change its due date. |
| <img src="docs/screenshots/ai-panel.en.png" alt="AI panel: proofread, summarize, suggest tags, extract tasks" /> | <img src="docs/screenshots/editor-light.en.png" alt="A travel note in the light theme" /> |
| **AI on the open note.** Proofread it, summarize it, translate it, extract its tasks or ask a question about it. | **9 light and dark themes**, plus an accent color of your choice. |

## Installation

1. Download **`NATIA_x.y.z_x64-setup.exe`** from the [latest release](https://github.com/Buntasam/NATIA/releases/latest).
2. Run it. A welcome wizard sets up the language, theme, AI, password and backup in a few minutes. You can skip any step.

The installer is not code-signed, so Windows SmartScreen shows "Windows protected your PC". Click **More info**, then **Run anyway**. NATIA offers later updates at startup, and updating keeps your notes.

## Features

### Writing
- **Rich editor**: headings, lists, checkboxes, tables, code blocks, quotes, colored highlights and images.
- **`/` menu** to insert anything from the keyboard. `Tab` cycles through the matches.
- **Formatting toolbar** above the selected text.
- **Callouts**: info, tip, warning and danger.
- **Links between notes** with `[[Title]]`. The notes that link to the open note are listed as backlinks.
- **Outline** of the note (`Ctrl+Shift+O`) and **find / replace** (`Ctrl+F`, `Ctrl+H`).
- **Voice dictation**, transcribed on your PC by Whisper, offline.
- **Meeting mode** (`Ctrl+Shift+M`): the meeting is transcribed live on your PC, then the AI writes the minutes (summary, decisions, tasks with due dates).
- **LaTeX formulas** (`$$x^2$$`) and **Mermaid diagrams** (flowchart, sequence, Gantt…), editable in the note.
- **Autosave** and **version history** with compare and restore (`Ctrl+Shift+H`).

### Organizing
- **Nested folders** with drag and drop, **tags**, colors, pinned notes and **tabs** (`Ctrl+Tab`, `Ctrl+W`).
- **Note list** that shows the start of each note and a relative date ("5 min ago", "yesterday"), with a compact mode.
- **Tasks** from all your notes (`Ctrl+Shift+T`):
  - due dates such as `@tomorrow`, `@friday` or `@15/11` (day/month);
  - **recurring tasks** such as `@every monday`;
  - Windows reminders;
  - a Kanban-style **board** view.
- **Daily note** (`Ctrl+D`), **calendar**, **reminders** and note **templates**.
- **Quick capture** from any application (`Ctrl+Alt+N`).
- **Related notes**: notes about the same topic, even without a link. NATIA also **suggests tags**.
- **Link graph** (`Ctrl+Shift+G`) of all your notes, or around the open note.
- **Web clipper**: an extension for Chrome and Edge sends a page, a selection or a link to NATIA, without going through the internet.
- **Multi-select** in the sidebar (`Ctrl+click`, `Shift+click`), fully usable from the keyboard (`Ctrl+Shift+E`).

### Finding
- **Full-text search** in titles, notes, attached PDFs and text in images (Windows OCR). The search ignores accents.
- **`Ctrl+P` palette** to open a note or run a command, with the filters `#tag`, `folder:…`, `@week` and `@month`.
- **"All my notes"**: ask the AI a question. It answers from your notes and cites the ones it used.

### AI
- **Built-in AI** (llama.cpp) with the model of your choice; NATIA points out the one that suits your PC. You can also use your own `.gguf` models.
- **Ollama**, **Claude**, **OpenAI**, **Gemini**, **Mistral** and the **Claude Code CLI** are also supported.
- What the AI can do with a note:
  - proofread it, summarize it, rename it or translate it;
  - rewrite it as an email or continue the text;
  - suggest tags, extract tasks and sort notes into folders.
- **Chat** about the open note, with saved history.
- **Context memory** that is reused in prompts.
- An indicator when text is sent to an online AI.

### Data and security
- **AES-256-GCM encryption** with an **Argon2id** key, using a password or a PIN. The key is tied to your PC, and a **recovery key** is provided.
- **Automatic locking** after inactivity, when the Windows session locks, or after sleep. Repeated wrong attempts lock you out for longer each time.
- **Automatic encrypted backups** to the folder of your choice (OneDrive is suggested), restored in one click.
- **Sync between PCs** through a shared folder, end-to-end encrypted, with conflict handling.
- **Attachments** are encrypted along with the notes.
- **Import** from Obsidian and Notion. **Export** to ZIP (with or without a password), Markdown, PDF or HTML.
- **Share** a note as a password-protected HTML page.

### Comfort
- **French and English**: interface, manual and prompts.
- Themes, accent color, editor font and width, and focus mode (`F11`).
- Subtle animations, turned off when Windows reduces animations.
- **Built-in manual** (Settings → Manual) and the list of shortcuts (`Ctrl+/`).
- Stays in the notification area for reminders. Starting with Windows is optional.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+N` | New note |
| `Ctrl+P` | Palette: open a note or a command |
| `Ctrl+Shift+P` | Commands only |
| `/` | Insert menu (headings, lists, table…) |
| `[[` | Link to a note |
| `Ctrl+D` | Daily note |
| `Ctrl+Alt+N` | Quick capture, from anywhere |
| `Ctrl+Shift+T` | Tasks |
| `Ctrl+Shift+M` | Meeting mode |
| `Ctrl+Shift+G` | Link graph |
| `Ctrl+Shift+A` | AI panel |
| `Ctrl+Shift+O` | Note outline |
| `Ctrl+Shift+H` | Version history |
| `Ctrl+Shift+F` | Global search |
| `Ctrl+Shift+E` | Go to the sidebar |
| `Ctrl+F` / `Ctrl+H` | Find / replace in the note |
| `Ctrl+Tab` / `Ctrl+W` / `Ctrl+1…9` | Next tab / close / go to tab n |
| `Alt+←` / `Alt+→` | Previous / next note |
| `F11` | Focus mode |
| `Ctrl+L` | Lock |
| `Ctrl+,` | Settings |
| `Ctrl+/` | All shortcuts |

## AI

### Built-in AI (recommended)
Set it up from the welcome wizard, or from Settings → Artificial intelligence → Built-in AI. NATIA checks your PC's memory and graphics card and points out the model that suits it; you choose which one to download. Nothing is downloaded without that choice, and the [llama.cpp](https://github.com/ggml-org/llama.cpp) engine comes with the first model:

| Model | Size | Best for |
|---|---|---|
| Gemma 3 1B | 0.8 GB | Modest PC (8 GB RAM) |
| Gemma 3 4B | 2.5 GB | 16 GB RAM or a small graphics card |
| Phi-4 mini | 2.5 GB | Alternative to Gemma 3 4B |
| Mistral 7B | 4.4 GB | Graphics card with 6 GB or more |
| Gemma 3 12B | 7.3 GB | Graphics card with 10 GB or more |

The engine and the models come from their official sources and are checked against their SHA-256 hashes. The engine only listens on this PC and uses a key that changes at every start. To use a `.gguf` model you already have, add it in "My models".

### Voice dictation
Dictation uses [whisper.cpp](https://github.com/ggml-org/whisper.cpp). It is installed the first time you use it, with the model of your choice (82 to 574 MB). Audio is transcribed on your PC and never sent anywhere.

### Ollama and online AI
- **Ollama**:
  1. Install [Ollama](https://ollama.com/).
  2. Download a model, for example `ollama pull gemma3:4b`.
  3. Choose Ollama in the settings.
- **Claude, OpenAI, Gemini, Mistral**: add an API key in Settings → Artificial intelligence → API keys & connections. The text you send then leaves your PC, and NATIA shows it.

## Security and privacy

Without a password, notes are stored **in plain text**. Once you turn on a password or a PIN (Settings → Security), NATIA encrypts all personal data:

- **Algorithms**: the key is derived with Argon2id (64 MB, 3 iterations). Each value is encrypted with AES-256-GCM and its own random nonce.
- **Key tied to your PC**: the key also uses a secret stored in the Windows Credential Manager. A copy of the data cannot be opened on another PC, even with the right password.
- **Recovery key**: shown only once. It reopens your notes after a forgotten password, a Windows reinstall or a new PC. Keep it outside NATIA.
- **What stays in plain text**: dates, the number of notes, and the lock-screen sticky notes.

A PIN is easier to guess than a password. For sensitive notes, use a long password.

**No data collection**: no account, no analytics, no ads. Data only leaves your PC when you use a feature that needs it:
- text sent to an online AI;
- checking for updates;
- downloading the built-in AI or dictation (from GitHub and Hugging Face).

The terms of use and the privacy policy are in Settings → Privacy.

### Where the data lives
The data is in `%APPDATA%\com.natia.app\`:

| Item | Contents |
|---|---|
| `natia.db` | SQLite database: notes, folders, versions, settings, API keys |
| `notes\` | Note contents (encrypted when a password is set) |
| `attachments\` | Images and attached files (encrypted the same way) |
| `llm\` | Engines and models for the built-in AI and dictation, no personal data |

To move to another PC, the simplest way is a backup or a password-protected export.

## Development

Requirements: [Node.js](https://nodejs.org/) 20 or later, stable [Rust](https://www.rust-lang.org/tools/install) and [Git](https://git-scm.com/).

```bash
git clone https://github.com/Buntasam/NATIA.git
cd NATIA/fablenote
npm install
npm run tauri dev
```

Before submitting a change:

```bash
npm run i18n:check     # English translations are complete
npm test               # UI tests (Vitest)
npm run build          # type check and build
cd src-tauri && cargo test --no-default-features --lib
```

These checks also run on GitHub on every push, with a weekly dependency audit. GitHub Actions builds the installers and signs them for updates on every `vX.Y.Z` tag (see [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)).

To regenerate the screenshots in this README, run `npm run screenshots`. It runs the app in Microsoft Edge with sample notes ([scripts/screenshots](fablenote/scripts/screenshots)).

| Layer | Technologies |
|---|---|
| UI | React 18, TypeScript, Tailwind CSS 3, Zustand |
| Editor | TipTap 3 (ProseMirror) |
| App | Tauri 2, Rust |
| Data | SQLite (rusqlite), AES-256-GCM, Argon2id, Windows Credential Manager |
| AI | llama.cpp, whisper.cpp, Ollama, Claude, OpenAI, Gemini and Mistral APIs |
| Tests | Vitest, cargo test, GitHub Actions |

The architecture is described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Contributing

Bug reports and ideas are welcome in the [issues](https://github.com/Buntasam/NATIA/issues). To contribute code, see [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

## License

NATIA is released under a **source-available license**. The code is public, but NATIA is not free software. The full text is in [LICENSE](LICENSE).

- ✅ Use NATIA for personal, non-commercial purposes
- ✅ Read and study the code, and modify it for your personal use
- ✅ Fork the repository to propose improvements through a pull request
- ❌ Any commercial use without permission
- ❌ Redistribute NATIA or a modified version outside this repository, even for free

For any other request, open an [issue](https://github.com/Buntasam/NATIA/issues).
