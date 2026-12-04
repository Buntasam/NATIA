// English manual (Settings → Manual). Same structure as manualContent.ts.
// Keep both files in sync when a feature changes.

import type { ManualChapter } from "./manualContent";

export const MANUAL_EN: ManualChapter[] = [
  // ─── Getting started ──────────────────────────────────────────────────────
  {
    id: "start",
    title: "Getting started",
    topics: [
      {
        title: "Create and save a note",
        blocks: [
          { steps: [
            "Press `Ctrl+N` (or the **New note** button in the sidebar) to create a note.",
            "Type the title at the top, then the content below.",
            "The note saves itself. The mode is set in the version history (`Ctrl+Shift+H`): automatic (1.5 s), balanced (5 s) or manual. `Ctrl+S` saves at any time.",
          ] },
          { tip: "When you quit the app, the current note is saved first." },
        ],
      },
      {
        title: "Organise with folders and tags",
        blocks: [
          { list: [
            "**New folder**: folder button at the top of the list. Folders can be nested.",
            "**Move**: drag a note or a folder onto another folder.",
            "**Colour**: right-click a folder or a note.",
            "**Tags**: at the bottom of the note, “+ add a tag” field. Click a tag to filter notes.",
          ] },
        ],
      },
      {
        title: "Trash",
        blocks: [
          { p: "A deleted note or folder goes to the trash (button at the bottom of the sidebar). You can restore it or delete it permanently. Right after deleting a note, “Undo” at the bottom of the window brings it back." },
        ],
      },
      {
        title: "Several notes at once",
        blocks: [
          { list: [
            "`Ctrl+click` a note to add it to the selection (along with the open note); `Shift+click` selects every note in between.",
            "The bar that appears below the list lets you **move**, **pin** or **delete** the whole selection; dragging a selected note onto a folder takes the others along. `Esc` clears the selection.",
            "Right-click → **Duplicate**: a copy of the note (content, tags, folder), opened right away. Attached files stay those of the original note.",
            "Dragging a note from the sidebar into another note inserts a `[[…]]` link to it.",
          ] },
          { p: "**With the keyboard**: `Ctrl+Shift+E` moves to the sidebar. Then `↑` `↓` (`Home`, `End`) go from note to note or folder, `Enter` opens, `→` / `←` expand or collapse a folder, `Space` selects, `Shift+↑↓` extends the selection, `Delete` moves to the trash, `Shift+F10` opens the menu." },
        ],
      },
      {
        title: "Accent color",
        blocks: [
          { p: "Settings → Appearance → **Accent color**: the color of buttons, links, quotes, checkboxes and the selection. “Theme default” (the first circle) goes back to the color of the chosen theme." },
        ],
      },
      {
        title: "App language",
        blocks: [
          { p: "Settings → Appearance → **Language**: French or English. On first launch, NATIA uses the Windows language." },
          { p: "The default AI prompts switch language too. Prompts you wrote yourself are left untouched, and so is the content of your notes." },
          { tip: "For prompts (and therefore answers) in a different language from the interface: Settings → Prompts → **Prompt language**, or the small flags next to “System prompt” in the AI panel (`Ctrl+Shift+A`)." },
        ],
      },
    ],
  },

  // ─── Editor ───────────────────────────────────────────────────────────────
  {
    id: "editor",
    title: "Editor",
    topics: [
      {
        title: "Voice dictation",
        blocks: [
          { steps: [
            "**Microphone** button at the top of the note. The first time, choose a model to download (Whisper Small recommended, 264 MB): dictation then runs **on this PC**, offline, sending nothing.",
            "Speak, pause if needed, then **Stop and transcribe**: the text arrives a few seconds later (faster with a small model).",
            "**Insert** puts it in the note; **Reformat with AI** fixes punctuation and structures the text first. **Play again** replays the recording.",
          ] },
          { tip: "The language is the app's language. The recording is never kept: the temporary file is deleted after transcription." },
        ],
      },
      {
        title: "Meeting mode",
        blocks: [
          { steps: [
            "`Ctrl+Shift+M` (or the **Meeting mode** icon, two people, at the top of the sidebar) opens the panel at the bottom right. Give it a title if you like, then **Start recording**.",
            "The meeting is transcribed **as it goes, on this PC** (Whisper, the same model as dictation): text appears about every 30 seconds. **Pause** and **Resume** at any time; you can keep using NATIA meanwhile.",
            "**End the meeting**, then choose: **Create the note with the minutes** (the AI writes a summary, the decisions and the tasks with their due dates, followed by the full transcript) or **Transcript only**.",
          ] },
          { p: "The note gets the “meeting” tag; tasks from the minutes show up in the Tasks view (`Ctrl+Shift+T`) and in the calendar when they have a due date." },
          { tip: "The audio is never kept, only the transcript. Auto-lock waits for the meeting to end. With the built-in AI nothing leaves the PC; with an online AI, only the transcript is sent to it for the minutes." },
        ],
      },
      {
        title: "Formatting",
        blocks: [
          { p: "The toolbar above the note offers: headings, bold, italic, underline, strikethrough, highlight, colours, lists, checkboxes, quotes, code blocks, links, images and tables." },
          { p: "**Select some text**: a small bar appears right above it, with bold, italic, underline, strikethrough, highlight, code, link and H1 to H3 headings. It also works in focus mode, without the toolbar. The number of selected words shows at the bottom of the note." },
          { p: "Markdown also works as you type: `# ` for a heading, `- ` for a list, `[ ] ` for a checkbox, `**text**` for bold. Type `/` to open the insert menu (`/heading`, `/table`… filters the list): `Tab` or `↑` `↓` to choose, `Shift+Tab` to go back up, `Enter` to confirm. Same in the `[[` menu." },
          { p: "**Callouts**: `/` then “callout” (blue info, green tip, orange warning, red danger) frames the paragraph. Click the callout's icon to change its color. They become Obsidian callouts (`> [!info]`) in Markdown exports, and the other way round on import." },
          { tip: "Pasted or inserted images are automatically reduced (1600 px max) so the database stays light." },
        ],
      },
      {
        title: "Formulas and diagrams",
        blocks: [
          { list: [
            "**Inline formula**: type `$$x^2$$` (two dollar signs on each side), or `/` then “Inline formula”.",
            "**Centered formula**: type `$$$\\sum_{i=1}^n i$$$` on a line, or `/` then “Formula”.",
            "Click a formula to edit it: the preview updates as you type, `Enter` confirms, `Shift+Enter` adds a line, `Esc` cancels. The syntax is LaTeX (`\\frac{a}{b}`, `\\sqrt{x}`, `\\alpha`…).",
            "**Diagram**: `/` then “Diagram” inserts a sample **Mermaid** chart (flowchart, sequence, Gantt, pie…). Edit the block's text: the drawing updates right below. A code block in the `mermaid` language does the same.",
          ] },
          { tip: "In Markdown exports, formulas become `$…$` and `$$…$$`, diagrams ```mermaid blocks: Obsidian and GitHub display them. Markdown import does the reverse." },
        ],
      },
      {
        title: "Links between notes (wikilinks)",
        blocks: [
          { steps: [
            "Type `[[` then a note's title, for example `[[Monday meeting]]`.",
            "Click the link to open the note.",
            "The “Links and backlinks” button at the top of the note shows the notes that point to it.",
          ] },
        ],
      },
      {
        title: "Reminders",
        blocks: [
          { steps: [
            "“Insert a reminder” button in the toolbar.",
            "Write the reminder text and choose the date and time.",
            "When it's due, Windows shows a notification. NATIA must be running, possibly tucked next to the clock (see “Startup and closing”).",
          ] },
        ],
      },
      {
        title: "Sticky notes",
        blocks: [
          { list: [
            "**In a note**: “Insert a sticky note” button in the toolbar.",
            "**On the lock screen**: “Sticky note” button at the bottom right. They can be moved, resized from the bottom-right corner and hidden with the eye icon.",
            "The Sticky notes button in the sidebar shows them from within the app.",
          ] },
          { warn: "Lock-screen sticky notes are not encrypted: don't put anything confidential on them." },
        ],
      },
      {
        title: "Focus mode and find in note",
        blocks: [
          { list: [
            "**Focus mode** (`F11`): button at the top of the note, full screen without the sidebar or toolbar. `Esc` or `F11` to leave.",
            "**Find / replace** in the note: `Ctrl+F`.",
          ] },
        ],
      },
      {
        title: "Export a note",
        blocks: [
          { p: "“More actions” menu (⋯) at the top of the note: export as Markdown, plain text, HTML or PDF. For PDF, choose “Microsoft Print to PDF” in the print window." },
        ],
      },
      {
        title: "Share a password-protected note",
        blocks: [
          { steps: [
            "“More actions” menu (⋯) → **Share (password-protected)…** (or `Ctrl+Shift+P` then “Share”).",
            "Choose a password (8 characters minimum), then **Save file**.",
            "Send the `.html` file by email or chat, and the password another way (text message, call).",
          ] },
          { p: "The recipient opens the file in any browser, without NATIA, and types the password. Without it the file contains nothing readable, not even the title (AES-256 encryption)." },
          { tip: "Attached files are not included; the note's images are." },
        ],
      },
    ],
  },

  // ─── Navigation ───────────────────────────────────────────────────────────
  {
    id: "nav",
    title: "Search and navigation",
    topics: [
      {
        title: "Find a note",
        blocks: [
          { list: [
            "**Palette** `Ctrl+P`: type a few letters of the title or content, then `Enter`. Matching commands show below the notes (theme, trash, lock, sync, share…); `Ctrl+Shift+P` (or `>`) shows commands only.",
            "**Tabs**: every opened note gets a tab above the editor. `Ctrl+Tab` / `Ctrl+Shift+Tab` to switch, `Ctrl+1…9` to jump to a tab, `Ctrl+W` or middle-click to close; drag a tab to move it. With the keyboard, on a tab: `←` `→` to switch, `Delete` to close. Settings → Appearance to hide them.",
            "**Global search** `Ctrl+Shift+F`: searches titles, content and the text of attached PDFs, ignoring case and accents.",
            "**Filters** in the `Ctrl+P` palette, mixed with the searched text: `#tag`, `folder:Work` (subfolders included, `folder:\"My projects\"` with spaces), `@today`, `@yesterday`, `@week`, `@month`, `@year` or `@15d` (modified since). Example: `budget #client @month`. Filters alone list the matching notes, most recent first.",
            "`Alt+←` / `Alt+→`: previous / next note.",
            "**Outline** `Ctrl+Shift+O` (or the list icon next to the title): the note's headings, on the left; click one to jump there, the current section is highlighted.",
            "A reopened note picks up **where you left it** (scroll position and cursor).",
          ] },
        ],
      },
      {
        title: "Views",
        blocks: [
          { list: [
            "**Overview** (small button under the note list): a map of all folders and notes.",
            "**Link graph** `Ctrl+Shift+G` (**Graph** button under the note list): each note linked with `[[…]]` becomes a dot, colored by its folder and bigger the more links it has. Wheel to zoom, drag to move, click to open the note. **Around the open note** shows only its neighbors (distance 1 to 3); **Unlinked notes** adds isolated notes; the search field finds a note in the graph (`Enter` opens it).",
            "**AI memory graph** (Settings → AI memory → **Open the graph**): the AI's memory as a network of nodes.",
            "**Calendar**: notes by last edit date.",
          ] },
        ],
      },
      {
        title: "Today's note and tasks",
        blocks: [
          { p: "**Quick capture** `Ctrl+Alt+N`, from any app (even with NATIA minimized next to the clock): a small window opens. Type an idea, `Enter`: it's a new note (the first line becomes the title). `Tab` switches to **Task**: it goes to the “Tasks” note. `Esc` closes. NATIA must be unlocked." },
          { list: [
            "**Today's note** `Ctrl+D` (or the calendar next to “New note”): opens today's note, titled with the date (“2026-11-10”) and filed in the **Journal** folder. It is created the first time.",
            "**Tasks** `Ctrl+Shift+T` (or the checklist icon at the top of the sidebar): every checkbox from all your notes, grouped by note. Filter **To do** / **Done**, search, tick them directly, or click a note's name to open it. To **create a task**, type it in the top field then `Enter`: it goes to the “Tasks” note (created if needed), today's note or the note chosen next to it.",
            "**Due date**: write `@tomorrow`, `@friday`, `@15/11` in the task (or pick a date next to it); it becomes “📅 2026-11-15”. In a note, write `📅 2026-11-15` or `@2026-11-15` directly. **By due date** groups overdue, today's and this week's tasks; the calendar shows them (green dot) and a Windows notification reminds you of today's.",
            "**Recurring tasks**: `@every monday`, `@every day`, `@every 2 weeks`, `@every month`, `@every year` (or `@chaque lundi`…) become “🔁 every monday” with a first due date. When you tick the task (in the view or in the note), the next one is added right below with its new date.",
            "**Board**: Overdue, Today, Upcoming, No due date and Done columns. Drag a task to a column to change its due date (or tick it by dropping it in “Done”).",
          ] },
        ],
      },
      {
        title: "Web clipper (Chrome and Edge)",
        blocks: [
          { steps: [
            "Settings → Application → **Web clipper** → **Connect to the browser**.",
            "In Chrome or Edge, open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, then **Load unpacked** and choose the folder shown by **Open the extension folder**.",
            "Pin the NATIA icon to the browser toolbar.",
          ] },
          { p: "Then one click on the icon (or `Alt+Shift+N`) sends the **page**, the **selected text** or a **link** to NATIA: a note is created with the “web” tag, the source and the date. Right-click offers the same choices. If NATIA is locked, the page waits until you unlock it." },
          { tip: "The page goes straight from the browser to NATIA, without the internet. Scripts and images are not kept. **Disconnect** removes the link with the browser; also remove the extension in the browser." },
        ],
      },
      {
        title: "Related notes and suggested tags",
        blocks: [
          { p: "The **Links** button (top of the note) shows **related notes**: those about the same thing, even without a `[[…]]` link. With smart search installed NATIA finds them by meaning; otherwise by shared words." },
          { p: "Below the note, next to the tags, NATIA **suggests tags**: those of related notes and existing tags whose name appears in the note. Click “+ tag” to add it." },
        ],
      },
      {
        title: "Version history",
        blocks: [
          { p: "`Ctrl+Shift+H` opens the history: compare two versions or restore one. Automatic saves are grouped into 5-minute slots, and each note keeps up to 200 versions." },
        ],
      },
      {
        title: "Keyboard shortcuts",
        blocks: [
          { table: { head: ["Shortcut", "Action"], rows: [
            ["Ctrl+N", "New note"],
            ["Ctrl+D", "Today's note"],
            ["Ctrl+Alt+N", "Quick capture (from anywhere)"],
            ["Ctrl+Shift+T", "Tasks"],
            ["Ctrl+Shift+O", "Note outline"],
            ["Ctrl+Shift+E", "Go to the sidebar"],
            ["Ctrl+P", "Palette (notes and commands)"],
            ["Ctrl+Shift+P", "Commands"],
            ["Ctrl+Tab", "Next tab"],
            ["Ctrl+W", "Close tab"],
            ["F11", "Focus mode (full screen)"],
            ["Ctrl+L", "Lock"],
            ["Ctrl+F", "Find in note"],
            ["Ctrl+Shift+F", "Global search"],
            ["Ctrl+,", "Settings"],
            ["Ctrl+Shift+A", "AI panel"],
            ["Ctrl+Shift+H", "Version history"],
            ["Ctrl+Shift+M", "Meeting mode"],
            ["Ctrl+Shift+G", "Link graph"],
            ["Ctrl+/", "Shortcut list"],
            ["Esc", "Close the panel / leave focus mode"],
          ] } },
        ],
      },
    ],
  },

  // ─── Choosing an AI ───────────────────────────────────────────────────────
  {
    id: "ai-choice",
    title: "AI: which option to choose?",
    topics: [
      {
        title: "Comparison",
        blocks: [
          { table: { head: ["Option", "Cost", "Privacy", "You need"], rows: [
            ["Built-in AI (recommended)", "Free", "Nothing leaves your PC", "A model of your choice, 0.8 to 7 GB to download"],
            ["Ollama (local)", "Free", "Nothing leaves your PC", "Install Ollama separately"],
            ["Claude, OpenAI, Gemini, Mistral (API)", "Pay as you go (Gemini and Mistral have a limited free tier)", "The text is sent to the provider", "An API key"],
            ["Claude Code CLI", "Included in a Claude subscription", "The text is sent to Anthropic", "Node.js and a subscription"],
          ] } },
          { tip: "For sensitive notes, use the built-in AI (or Ollama). For the best answer quality, an online API." },
        ],
      },
    ],
  },

  // ─── Built-in AI ──────────────────────────────────────────────────────────
  {
    id: "local-ai",
    title: "Built-in AI (recommended)",
    topics: [
      {
        title: "Install: choose your model",
        blocks: [
          { steps: [
            "Settings → Artificial intelligence → Built-in AI: the list of models appears, with the **Recommended for this PC** badge on the one that suits your RAM and graphics card.",
            "Click **Download** next to the model you want. Nothing is downloaded before that click; the llama.cpp engine (33 MB) comes with the first model.",
            "When it's done, that model becomes NATIA's AI: open the AI panel (`Ctrl+Shift+A`) to try it.",
          ] },
          { p: "Everything runs on your PC: no text is sent over the internet. The connection is only used for the one-time download." },
          { tip: "The first message loads the model into memory: a few seconds with a graphics card, up to a minute without." },
        ],
      },
      {
        title: "Choose another model",
        blocks: [
          { p: "In the same section, each model can be downloaded, used or deleted. The “Recommended for this PC” badge takes your RAM and graphics card into account." },
          { table: { head: ["Model", "Size", "For"], rows: [
            ["Gemma 3 1B", "0.8 GB", "Modest PC (8 GB of RAM)"],
            ["Gemma 3 4B", "2.5 GB", "16 GB of RAM or a small graphics card"],
            ["Phi-4 mini", "2.5 GB", "Alternative to Gemma 3 4B"],
            ["Mistral 7B", "4.4 GB", "Graphics card with 6 GB or more"],
            ["Gemma 3 12B", "7.3 GB", "Graphics card with 10 GB or more"],
          ] } },
        ],
      },
      {
        title: "Add your own models",
        blocks: [
          { steps: [
            "Download a model in **.gguf** format, for example from Hugging Face (“Find models on Hugging Face” link in the settings). Pick an “Instruct” or “Chat” version, ideally quantized as **Q4_K_M**.",
            "Settings → Artificial intelligence → **My models** → **Add models (.gguf)…**: choose one or more files.",
            "Click **Use**, or pick it from the model list in the AI panel.",
          ] },
          { list: [
            "The file is not copied: NATIA remembers where it is. If you move it, add it again.",
            "**Remove** takes it off the list without deleting the file.",
            "Choose a model smaller than your graphics card memory (or half your RAM), otherwise it will be slow or won't start.",
          ] },
          { tip: "These models are not checked by NATIA: get them from well-known authors (ggml-org, bartowski, unsloth, lmstudio-community…)." },
        ],
      },
      {
        title: "Security and disk space",
        blocks: [
          { list: [
            "The engine and models only come from their official sources (llama.cpp's GitHub, Hugging Face) and are checked against their fingerprint before use.",
            "The engine can only be reached from this PC, with a secret key changed at every start, and it stops with NATIA.",
            "Files live in `%APPDATA%\\com.natia.app\\llm`. Delete a model from the settings to free up space.",
          ] },
        ],
      },
    ],
  },

  // ─── Ollama ───────────────────────────────────────────────────────────────
  {
    id: "ollama",
    title: "Ollama (local alternative)",
    topics: [
      {
        title: "1. Install Ollama",
        blocks: [
          { steps: [
            "Download Ollama for Windows from the official website.",
            "Run `OllamaSetup.exe` and follow the installer.",
            "Ollama starts on its own: a llama icon appears next to the Windows clock.",
            "To check, open a terminal (Windows key, type `cmd`) and type:",
          ] },
          { code: "ollama --version" },
          { links: [{ label: "Download Ollama", url: "https://ollama.com/download" }] },
        ],
      },
      {
        title: "2. Pick a model that suits your PC",
        blocks: [
          { p: "A model too big for your machine can take minutes to answer, or not start at all. To see your RAM: `Ctrl+Shift+Esc` → Performance → Memory. For the graphics card: same tab, GPU." },
          { table: { head: ["Your PC", "Suggested models", "Size"], rows: [
            ["8 GB of RAM, no graphics card", "gemma3:1b, qwen2.5:1.5b", "≈ 1 GB"],
            ["16 GB of RAM", "phi4-mini, llama3.2:3b, gemma3:4b", "2 to 3 GB"],
            ["Graphics card with 8 GB of video memory or more", "mistral, llama3.1:8b", "4 to 5 GB"],
          ] } },
          { links: [{ label: "Model library", url: "https://ollama.com/library" }] },
        ],
      },
      {
        title: "3. Download the model",
        blocks: [
          { p: "Two ways to do it:" },
          { list: [
            "**From NATIA**: AI panel (`Ctrl+Shift+A`) → Ollama → **+** button next to the model picker, type the name (for example `gemma3:1b`) and start the download.",
            "**From a terminal**:",
          ] },
          { code: "ollama pull gemma3:1b" },
          { p: "To see installed models: `ollama list`. To remove one: `ollama rm model-name`." },
        ],
      },
      {
        title: "4. Set up NATIA",
        blocks: [
          { steps: [
            "Settings → Artificial intelligence → Provider: **Ollama**.",
            "Server URL: leave `http://localhost:11434`.",
            "Default model: the name of the downloaded model, for example `gemma3:1b`.",
            "Click **Save**, then open the AI panel to try it.",
          ] },
        ],
      },
      {
        title: "Common problems",
        blocks: [
          { list: [
            "**“Connection refused” or no model listed**: Ollama isn't running. Start it from the Start menu, then click the Refresh button in the AI panel.",
            "**Very slow answers**: pick a smaller model (see the table).",
            "**“model not found”**: the name in NATIA must be exactly the one shown by `ollama list`.",
            "**Disk space**: models live in `C:\\Users\\<you>\\.ollama\\models`. Remove unused ones with `ollama rm`.",
          ] },
        ],
      },
    ],
  },

  // ─── Online APIs ──────────────────────────────────────────────────────────
  {
    id: "api",
    title: "Online AI (API keys)",
    topics: [
      {
        title: "1. Get an API key",
        blocks: [
          { steps: [
            "Create an account with the provider you chose.",
            "Add a payment method or credit if the provider asks for it (Claude and OpenAI do).",
            "Create an API key and copy it right away: it's often shown only once.",
          ] },
          { links: [
            { label: "Claude (Anthropic)", url: "https://console.anthropic.com/settings/keys" },
            { label: "OpenAI", url: "https://platform.openai.com/api-keys" },
            { label: "Gemini (Google)", url: "https://aistudio.google.com/apikey" },
            { label: "Mistral", url: "https://console.mistral.ai/api-keys" },
          ] },
          { warn: "An API key gives access to your paid account: don't share it. Set a spending limit in the provider's console." },
        ],
      },
      {
        title: "2. Add the key to NATIA",
        blocks: [
          { steps: [
            "Settings → Artificial intelligence → **API keys & connections**.",
            "Add a connection: name, provider, key, colour and model.",
            "In the AI panel, pick the connection in the selector, then click **Test** to check the key.",
          ] },
          { p: "You can save several keys (for example a personal one and a work one) and switch between them. Keys are stored in Windows Credential Manager." },
          { tip: "An “Online AI” banner reminds you when your notes' text goes to an outside provider." },
        ],
      },
    ],
  },

  // ─── Claude Code CLI ──────────────────────────────────────────────────────
  {
    id: "cli",
    title: "Claude Code CLI (Claude subscription)",
    topics: [
      {
        title: "Install and sign in",
        blocks: [
          { p: "With a Claude subscription (Pro or Max), NATIA can use Claude without an API key, through the Claude Code command-line tool." },
          { steps: [
            "Install Node.js (LTS version) from the official website.",
            "Open a terminal and install Claude Code:",
          ] },
          { code: "npm install -g @anthropic-ai/claude-code" },
          { steps: [
            "Run `claude` in the terminal and sign in to your Claude account.",
            "In NATIA: Settings → Artificial intelligence → Provider: **Claude CLI**, then **Check the installation**.",
          ] },
          { links: [{ label: "Download Node.js", url: "https://nodejs.org/" }] },
          { tip: "If the check fails right after installing, restart NATIA so it finds the `claude` command." },
        ],
      },
    ],
  },

  // ─── Using the AI ─────────────────────────────────────────────────────────
  {
    id: "ai-use",
    title: "Using the AI in NATIA",
    topics: [
      {
        title: "The AI panel",
        blocks: [
          { p: "`Ctrl+Shift+A` or the AI button at the top of the note. Actions apply to the open note:" },
          { list: [
            "**Correct**: spelling and grammar, with changes highlighted before applying.",
            "**Summarise**, **Rename** (gives the note a title), **Sort all notes** (suggests a folder for each note).",
            "**Suggest tags** (preferably among your existing tags) and **Extract tasks** (the action items written in the text, with their due date): tick what you keep, then add it to the note.",
            "**Translate**, **Formalise** (rewrites as an email), **Continue** the text.",
          ] },
        ],
      },
      {
        title: "Chat",
        blocks: [
          { p: "Chat with the AI, with the open note as context. Chat history length is set in Settings → Artificial intelligence." },
          { p: "Conversations are saved (encrypted if a password is set) and listed to the right of the chat: click one to resume it, the pencil (or double-click) to rename it, the bin (twice) to delete it, and **New** to start another. The **Search** field filters conversations by their content. Opening a note resumes its last conversation." },
          { p: "The button next to **New** inserts the whole conversation into the open note." },
        ],
      },
      {
        title: "Attach files",
        blocks: [
          { steps: [
            "In a note, click the **paperclip** in the toolbar and choose one or more files (100 MB maximum each), or **drag them** straight into the note. A dragged image is shown in the note.",
            "A “📎 file name” chip appears in the note: click it to open the file with its app.",
          ] },
          { p: "**Linked files** (paperclip at the bottom of the sidebar) lists every attached file: search, open, **Save as…**, delete and go to the note." },
          { p: "NATIA reads the text of attached **PDFs** (and text files): search finds the note that holds the file, with a “📎 file name” excerpt." },
          { p: "**Images** (a photo of a whiteboard, a screenshot) and **scanned PDFs** are read by the OCR built into Windows: their text is searchable too, with nothing to download. Recognized languages are those installed in Windows (Settings → Time & language)." },
          { p: "Files are stored with your notes, encrypted if a password is set, and included in exports, backups and sync. Permanently deleting a note deletes its files." },
          { p: "**Images** pasted or dropped into a note are stored the same way (encrypted, apart from the text) without showing in “Linked files”: the note stays light and their text is searchable. Exports (HTML, Markdown, sharing, backup) put them back into the page." },
        ],
      },
      {
        title: "Ask all your notes",
        blocks: [
          { steps: [
            "Open the chat (`Ctrl+Shift+A`, then **Chat**).",
            "At the start of a conversation, choose **All my notes** instead of the open note.",
            "Ask your question, for example “What did I decide for the Orion project?”.",
          ] },
          { p: "NATIA searches this PC for the notes containing the words of the question, gives excerpts to the AI, and shows the **notes used** under the answer: click one to open it. The text of **attached PDFs** counts too." },
          { tip: "With the built-in AI or Ollama, nothing leaves your PC. With an online AI, excerpts of the notes found are sent to it." },
          { p: "**Smart search** (Settings → Artificial intelligence, below the models, 0.6 GB): NATIA also finds notes that cover the topic in other words. The first question reads all your notes (“Reading your notes…”), later ones only the notes that changed. Everything stays on this PC, encrypted if a password is set." },
        ],
      },
      {
        title: "AI memory",
        blocks: [
          { p: "Information the AI keeps from one chat to the next (your preferences, your projects…). Manage it in Settings → AI memory, or in the graph (same section, **Open the graph**)." },
        ],
      },
      {
        title: "Tuning the answers",
        blocks: [
          { list: [
            "**Temperature**: low = precise, consistent answers; high = more creative.",
            "**Token usage** (Eco → Max): answer length. Eco costs less with a paid API.",
            "**Prompts**: edit the instructions of each action in Settings → Prompts. The default prompts follow the prompt language (the app language unless you choose otherwise).",
          ] },
        ],
      },
    ],
  },

  // ─── Security ─────────────────────────────────────────────────────────────
  {
    id: "security",
    title: "Security and password",
    topics: [
      {
        title: "Set a password",
        blocks: [
          { steps: [
            "Settings → Security → **Enable**.",
            "Choose a password (recommended) or a PIN. The meter shows how strong it is.",
            "Write down the **recovery key** shown: it will never be shown again.",
          ] },
          { p: "All personal data is then encrypted (AES-256): notes, titles, folders, tags, versions, settings, API keys and AI memory. The password only works on this PC and this Windows account." },
        ],
      },
      {
        title: "Recovery key",
        blocks: [
          { p: "It lets you open your notes again if you forget the password, reinstall Windows or change PC." },
          { steps: [
            "On the lock screen: **Forgot your password or new PC?**",
            "Enter the key (capitals, dashes and spaces are optional).",
            "Choose a new password.",
          ] },
          { p: "Lost the key? Settings → Security → **New key** creates another one; the old one stops working." },
          { warn: "Keep it outside NATIA (on paper, in a password manager). Without the password and the recovery key, the notes are lost." },
        ],
      },
      {
        title: "Locking",
        blocks: [
          { list: [
            "**Automatic** after inactivity (configurable), when Windows locks (`Windows+L`) or when the PC wakes from sleep.",
            "**Manual**: padlock at the top of the sidebar, `Ctrl+L`, or “Lock” in the menu of the icon next to the clock.",
            "**Mistakes**: after 4 failed attempts, the app locks for longer and longer (30 s, 1 min… up to 24 h), even after a restart.",
          ] },
        ],
      },
      {
        title: "Reset the app",
        blocks: [
          { p: "“Reset the app” (lock screen or Settings → Data) erases all notes, settings and keys so you can start over." },
          { warn: "This can't be undone. Try the recovery key first." },
        ],
      },
    ],
  },

  // ─── Backup ───────────────────────────────────────────────────────────────
  {
    id: "backup",
    title: "Backup and changing PC",
    topics: [
      {
        title: "Export",
        blocks: [
          { p: "Settings → Data → Export. Three formats:" },
          { table: { head: ["Format", "Protection", "Opens with"], rows: [
            ["Standard ZIP", "None, notes unencrypted", "Windows"],
            ["Protected AES-256", "Password, strong encryption", "7-Zip"],
            ["Windows-compatible", "Password, weak encryption", "Windows"],
          ] } },
          { links: [{ label: "Download 7-Zip", url: "https://www.7-zip.org/" }] },
          { tip: "Turn on the weekly reminder (Settings → Data) so you don't forget." },
        ],
      },
      {
        title: "Sync several PCs",
        blocks: [
          { steps: [
            "On the first PC: Settings → Data → **Sync between several PCs**: turn on the switch.",
            "Click **OneDrive**, **Dropbox** or **Google Drive** (the app must be installed and signed in to your account): NATIA creates a “NATIA-sync” folder in it. Or **Choose…** another folder, for example on a USB stick.",
            "Choose a **sync password** (8 characters minimum), then **Save**.",
            "On the other PC: same cloud app (same account) or same folder, and same password.",
          ] },
          { p: "NATIA syncs at startup, every 5 minutes and when you come back to the window (**Sync now** to force it). Notes, folders, tags, trash and attached files follow." },
          { p: "The **cloud** at the top of the sidebar shows the state: green = up to date (hover for the last sync time), spinning arrows = syncing, red = error. Click it to sync." },
          { tip: "If a note was changed on both PCs between two syncs, the most recent version is kept and the other becomes a “(conflict …)” note. Nothing is lost; each received note also keeps a version in its history." },
          { p: "An **orange cloud with a number** then shows next to the sync cloud: click it to see the conflicts. **Compare** shows both versions side by side; **Keep current version** or **Keep the copy** resolves it, the other version goes to the trash." },
          { warn: "The whole shared folder is encrypted with the sync password: without it, its notes are unreadable, even for you. Write it down." },
        ],
      },
      {
        title: "Automatic backup",
        blocks: [
          { steps: [
            "Settings → Data → **Automatic backup**: turn on the switch.",
            "**Choose…**: the backup folder (OneDrive, USB stick, external drive…).",
            "Pick the frequency (every day or every week) and how many backups to keep, then **Save**.",
          ] },
          { p: "NATIA writes a `NATIA-sauvegarde-date.zip` archive at startup when the previous one is old enough, and deletes the oldest beyond the number chosen. **Back up now** makes one right away." },
          { warn: "If your notes are password-protected, backups must be too (AES-256). Write this password down: without it, the archives won't open." },
          { p: "To restore: Settings → Data → **Import**, then choose the archive." },
        ],
      },
      {
        title: "Import",
        blocks: [
          { p: "Settings → Data → Import: pick a NATIA export (any of the three formats). Notes already present aren't duplicated." },
        ],
      },
      {
        title: "Moving to a new PC",
        blocks: [
          { steps: [
            "On the old PC: make a protected AES-256 export.",
            "On the new PC: install NATIA, then Settings → Data → Import.",
            "Set the password again and write down the new recovery key.",
          ] },
          { p: "Alternative: copy the `%APPDATA%\\com.natia.app` folder. On the new PC, it opens with the recovery key." },
        ],
      },
    ],
  },

  // ─── Startup, updates and help ────────────────────────────────────────────
  {
    id: "help",
    title: "Startup, updates and help",
    topics: [
      {
        title: "Startup and closing",
        blocks: [
          { list: [
            "**Closing the window** tucks NATIA next to the Windows clock: it keeps running and reminders keep ringing. Click the icon to bring the window back.",
            "**To really quit**: right-click the icon → **Quit**.",
            "Settings → Application → **Startup and closing**: turn off this behaviour, or start NATIA with Windows.",
            "Opening NATIA a second time brings back the window that's already open.",
          ] },
        ],
      },
      {
        title: "Updates",
        blocks: [
          { p: "At startup, a window offers the new version: **Update** installs it (the current note is saved, then NATIA restarts), **Later** postpones it to the next launch. Settings → Application to turn the check off or check manually. Your notes are kept." },
        ],
      },
      {
        title: "Setup guide",
        blocks: [
          { p: "On first launch (and after a reset), a wizard sets everything up in a few clicks, without going through the settings: language and terms, theme and accent color, AI (built-in, with the model of your choice, or an API key, with a test), password, automatic backup (OneDrive suggested if installed). Only the terms are required; the rest can wait. It ends with a **welcome note** to tick through the essentials. Settings → Application → **Show the guide** to reopen it." },
          { p: "As long as no AI is ready, the AI panel also shows the **list of models** to download." },
        ],
      },
      {
        title: "Report a bug or suggest an idea",
        blocks: [
          { p: "Settings → Application: links to the project's issues (bugs) and discussions (ideas, questions) on GitHub. Mention your NATIA version, your Windows version and the steps to reproduce the problem." },
        ],
      },
    ],
  },
];
