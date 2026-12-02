// Notes de démonstration pour les captures d'écran du README (contenu fictif), en français
// ou en anglais selon `?lang=` de la page.

const EN = new URLSearchParams(location.search).get("lang") === "en";

const today = new Date();
const ago = (minutes: number) => new Date(today.getTime() - minutes * 60_000).toISOString();
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inDays = (n: number) => iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));

const task = (text: string, checked = false) =>
  `<li data-type="taskItem" data-checked="${checked}"><label><input type="checkbox"${checked ? " checked" : ""}><span></span></label><div><p>${text}</p></div></li>`;
const tasks = (...items: string[]) => `<ul data-type="taskList">${items.join("")}</ul>`;
const table = (rows: string[][]) =>
  `<table><tbody>${rows.map((r, i) => `<tr>${r.map((c) => (i === 0 ? `<th><p>${c}</p></th>` : `<td><p>${c}</p></td>`)).join("")}</tr>`).join("")}</tbody></table>`;

export interface DemoNote {
  id: string; title: string; tags: string[]; folder: string | null;
  created_at: string; updated_at: string; content: string;
}

const id = (n: number) => `0000000${n}-0000-4000-8000-00000000000${n}`;

// Dossiers : [français, anglais]
const F = {
  work: EN ? "Work" : "Travail",
  meetings: EN ? "Work/Meetings" : "Travail/Réunions",
  perso: EN ? "Personal" : "Perso",
  cooking: EN ? "Personal/Cooking" : "Perso/Cuisine",
  writing: EN ? "Writing" : "Écriture",
  reading: EN ? "Reading" : "Lectures",
  journal: "Journal",
};

const FR_NOTES: Omit<DemoNote, "id" | "created_at" | "updated_at">[] = [
  {
    title: "Réunion produit — sprint 14", tags: ["réunion", "produit"], folder: F.meetings,
    content: [
      "<p>Présents : Camille, Hugo, Inès, Malik. Objectif : décider du contenu de la version de janvier.</p>",
      '<div data-callout="tip"><p><strong>Décision :</strong> on livre l\'export PDF avant la synchronisation mobile.</p></div>',
      "<h2>Points abordés</h2>",
      "<ul><li><p>Retours de la bêta : la recherche est jugée <mark data-color=\"#fef08a\" style=\"background-color: #fef08a\">très rapide</mark>, l'accueil trop long.</p></li><li><p>Performances : ouverture d'une note sous 100 ms sur les PC de test.</p></li><li><p>Budget : voir [[Budget 2027]].</p></li></ul>",
      "<h2>Actions</h2>",
      tasks(
        task(`Rédiger les spécifications de l'export PDF 📅 ${inDays(2)}`),
        task(`Préparer la démo pour le comité 📅 ${inDays(0)}`),
        task(`Relancer le prestataire d'hébergement 📅 ${inDays(-1)}`),
        task("Envoyer le compte rendu à l'équipe", true),
        task(`Planifier les tests utilisateurs 📅 ${inDays(9)}`),
      ),
      "<h2>Chiffres clés</h2>",
      table([["Indicateur", "Sprint 13", "Sprint 14"], ["Bêta-testeurs actifs", "148", "212"], ["Bugs ouverts", "23", "9"]]),
    ].join(""),
  },
  {
    title: "Voyage à Lisbonne", tags: ["voyage"], folder: F.perso,
    content: [
      "<p>Du 14 au 18 mars, à trois. Logement réservé dans l'Alfama.</p>",
      "<h2>À préparer</h2>",
      tasks(
        task("Réserver les billets de train pour l'aéroport", true),
        task(`Acheter la carte Viva Viagem 📅 ${inDays(5)}`),
        task("Lister les restaurants conseillés par Inès"),
      ),
      "<h2>Itinéraire</h2>",
      "<ol><li><p><strong>Jour 1</strong> — Alfama, miradouro da Graça, tram 28.</p></li><li><p><strong>Jour 2</strong> — Belém : monastère des Hiéronymites, pastéis.</p></li><li><p><strong>Jour 3</strong> — Sintra en train, palais de la Pena.</p></li></ol>",
      '<div data-callout="warning"><p>Prévoir des chaussures confortables : les rues pavées glissent sous la pluie.</p></div>',
    ].join(""),
  },
  {
    title: "Budget 2027", tags: ["finances"], folder: F.work,
    content: "<p>Première estimation, à valider avec la direction.</p>" + table([["Poste", "Montant"], ["Hébergement", "4 800 €"], ["Outils", "2 150 €"], ["Formation", "3 000 €"]]),
  },
  {
    title: "Idées d'articles", tags: ["écriture"], folder: F.writing,
    content: "<p>Sujets à creuser cet hiver, du plus avancé au plus vague.</p><ul><li><p>Écrire tous les jours : ce que trois mois de journal m'ont appris.</p></li><li><p>Prendre des notes en réunion sans perdre le fil.</p></li><li><p>Le classement par dossiers est-il dépassé ?</p></li></ul>",
  },
  {
    title: "Curry de lentilles corail", tags: ["recette"], folder: F.cooking,
    content: "<p>Pour 4 personnes, 30 minutes. Une valeur sûre les soirs de semaine.</p><h2>Ingrédients</h2><ul><li><p>250 g de lentilles corail</p></li><li><p>40 cl de lait de coco</p></li><li><p>1 oignon, 2 gousses d'ail, gingembre frais</p></li></ul>",
  },
  {
    title: "Le Mythe de Sisyphe — notes de lecture", tags: ["lecture"], folder: F.reading,
    content: "<blockquote><p>« Il faut imaginer Sisyphe heureux. »</p></blockquote><p>L'absurde naît de la confrontation entre l'appel humain et le silence du monde.</p>",
  },
  {
    title: "Journal — lundi", tags: [], folder: F.journal,
    content: "<p>Bonne séance de course ce matin, 8 km sous la bruine. Commencé le livre conseillé par Hugo.</p>",
  },
  {
    title: "Bienvenue dans NATIA", tags: [], folder: null,
    content: "<p>Cette note vous fait découvrir NATIA en quelques minutes.</p>",
  },
];

const EN_NOTES: typeof FR_NOTES = [
  {
    title: "Product meeting — sprint 14", tags: ["meeting", "product"], folder: F.meetings,
    content: [
      "<p>Attendees: Camille, Hugo, Inès, Malik. Goal: decide what ships in the January release.</p>",
      '<div data-callout="tip"><p><strong>Decision:</strong> PDF export ships before mobile sync.</p></div>',
      "<h2>Discussion</h2>",
      "<ul><li><p>Beta feedback: search feels <mark data-color=\"#fef08a\" style=\"background-color: #fef08a\">really fast</mark>, onboarding is too long.</p></li><li><p>Performance: notes open in under 100 ms on the test PCs.</p></li><li><p>Budget: see [[Budget 2027]].</p></li></ul>",
      "<h2>Action items</h2>",
      tasks(
        task(`Write the PDF export spec 📅 ${inDays(2)}`),
        task(`Prepare the demo for the steering committee 📅 ${inDays(0)}`),
        task(`Follow up with the hosting provider 📅 ${inDays(-1)}`),
        task("Send the minutes to the team", true),
        task(`Schedule user testing 📅 ${inDays(9)}`),
      ),
      "<h2>Key figures</h2>",
      table([["Metric", "Sprint 13", "Sprint 14"], ["Active beta testers", "148", "212"], ["Open bugs", "23", "9"]]),
    ].join(""),
  },
  {
    title: "Trip to Lisbon", tags: ["travel"], folder: F.perso,
    content: [
      "<p>March 14 to 18, three of us. Flat booked in Alfama.</p>",
      "<h2>To do</h2>",
      tasks(
        task("Book the airport train tickets", true),
        task(`Buy a Viva Viagem card 📅 ${inDays(5)}`),
        task("List the restaurants Inès recommended"),
      ),
      "<h2>Itinerary</h2>",
      "<ol><li><p><strong>Day 1</strong> — Alfama, Graça viewpoint, tram 28.</p></li><li><p><strong>Day 2</strong> — Belém: Jerónimos Monastery, pastéis.</p></li><li><p><strong>Day 3</strong> — Sintra by train, Pena Palace.</p></li></ol>",
      '<div data-callout="warning"><p>Bring comfortable shoes: the cobblestones get slippery in the rain.</p></div>',
    ].join(""),
  },
  {
    title: "Budget 2027", tags: ["finance"], folder: F.work,
    content: "<p>First estimate, to be approved by management.</p>" + table([["Item", "Amount"], ["Hosting", "€4,800"], ["Tools", "€2,150"], ["Training", "€3,000"]]),
  },
  {
    title: "Article ideas", tags: ["writing"], folder: F.writing,
    content: "<p>Topics to dig into this winter, from most to least advanced.</p><ul><li><p>Writing every day: what three months of journaling taught me.</p></li><li><p>Taking meeting notes without losing the thread.</p></li><li><p>Are folders outdated?</p></li></ul>",
  },
  {
    title: "Red lentil curry", tags: ["recipe"], folder: F.cooking,
    content: "<p>Serves 4, 30 minutes. A weeknight staple.</p><h2>Ingredients</h2><ul><li><p>250 g red lentils</p></li><li><p>400 ml coconut milk</p></li><li><p>1 onion, 2 garlic cloves, fresh ginger</p></li></ul>",
  },
  {
    title: "The Myth of Sisyphus — reading notes", tags: ["reading"], folder: F.reading,
    content: "<blockquote><p>“One must imagine Sisyphus happy.”</p></blockquote><p>The absurd is born of the confrontation between the human need and the unreasonable silence of the world.</p>",
  },
  {
    title: "Journal — Monday", tags: [], folder: F.journal,
    content: "<p>Good run this morning, 8 km in the drizzle. Started the book Hugo recommended.</p>",
  },
  {
    title: "Welcome to NATIA", tags: [], folder: null,
    content: "<p>This note walks you through NATIA in a few minutes.</p>",
  },
];

// Dernière modification : il y a 4 min, 1 h 35, hier, 2 jours, 4 jours, 9 jours, 2 jours, 30 jours.
const AGES = [4, 95, 60 * 26, 60 * 50, 60 * 24 * 4, 60 * 24 * 9, 60 * 24 * 2, 60 * 24 * 30];

export const NOTES: DemoNote[] = (EN ? EN_NOTES : FR_NOTES).map((n, i) => ({
  ...n, id: id(i + 1), created_at: ago(AGES[i] + 600), updated_at: ago(AGES[i]),
}));

export const FOLDERS = [F.work, F.meetings, F.perso, F.cooking, F.writing, F.reading, F.journal];
/** Dossiers dépliés sur les captures. */
export const OPEN_FOLDERS = [F.work, F.meetings, F.perso];

export const COLORS: Record<string, string> = {
  [`note:${id(1)}`]: "#d97757",
  [`folder:${F.work}`]: "#3b82f6",
  [`folder:${F.perso}`]: "#22c55e",
};

/** Texte brut d'une note (aperçus). */
export const plain = (html: string) =>
  html.replace(/<\/(p|li|h\d|td|th|blockquote|div)>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/** Cases à cocher de toutes les notes (vue Tâches). */
export function allTasks() {
  const out: { note_id: string; note_title: string; folder: string | null; updated_at: string; index: number; text: string; checked: boolean }[] = [];
  for (const n of NOTES) {
    const re = /<li data-type="taskItem" data-checked="(true|false)">.*?<p>(.*?)<\/p>/g;
    let m: RegExpExecArray | null;
    let index = 0;
    while ((m = re.exec(n.content))) {
      out.push({ note_id: n.id, note_title: n.title, folder: n.folder, updated_at: n.updated_at, index: index++, text: m[2], checked: m[1] === "true" });
    }
  }
  return out;
}
