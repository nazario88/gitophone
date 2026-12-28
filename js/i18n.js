// Le français est dans la page ; l'anglais remplace.
const EN = {
  docTitle: 'Git de Barbarie: hear your year of code',
  h1: 'Hear your year of code', lead: 'Each project becomes an instrument, each week a bar. Enter your GitHub username to hear what you built.',
  user: 'GitHub username', userError: 'Enter a GitHub username: letters, digits and hyphens.', year: 'Year', compose: 'Compose',
  addPrivate: 'Add my private projects', speed: 'Speed', volume: 'Volume', share: 'Share',
  shareTitle: 'Share the tune', close: 'Close', copyLink: 'Copy link', native: 'Other apps',
  files: 'Download', video: 'Video, 30 s', image: 'Image', wav: 'Full audio',
  privTitle: 'Add your private projects',
  priv1: 'GitHub opens a window where you pick the repositories to play. Access is read-only.',
  priv2: 'The site only reads dates and repository names. It cuts its own access as soon as it has finished reading.',
  connect: 'Authorize on GitHub', byFile: 'Without authorization, using a file',
  file1: 'Run this command in the folder that contains your projects. It writes your commit dates to a file, which your browser reads without uploading it.',
  pick: 'Choose commits.txt', copySh: 'Copy the Bash command', copyPs: 'Copy the PowerShell command',
  howTitle: 'What you are hearing',
  h1t: 'Instruments are your projects', p1: 'The five busiest each get their own. The others share the sleigh bells. Mute a track to isolate a project.',
  h2t: 'Pitch follows the hour', p2: 'Night commits sound low, evening ones high. A month with more night work than the others turns minor.',
  h3t: 'Rhythm follows activity', p3: 'A quiet week only has a bass line. A busy one brings in chords, then drums.',
  privacy: 'No account, no cookies, no analytics. Your data stays in your browser and disappears when you close the page.',
  source: 'Source code', unaffiliated: 'Independent project, not affiliated with GitHub.',
};

const UI = {
  fr: {
    play: 'Écouter', pause: 'Mettre en pause', other: 'English',
    instruments: ['Flûte', 'Célesta', 'Pizzicato', 'Basson', 'Marimba', 'Grelots'],
    tonics: { 0: 'do', 2: 'ré', 3: 'mi bémol', 5: 'fa', 7: 'sol', 9: 'la', 10: 'si bémol' },
    forms: { nocturne: 'Nocturne', aubade: 'Aubade', promenade: 'Promenade', serenade: 'Sérénade' },
    title: (f, t, m) => `${f} en ${t} ${m ? 'mineur' : 'majeur'}`,
    line: (who, n, y) => `${who ? `${who}, ` : ''}${n} commit${n === '1' ? '' : 's'} en ${y}`,
    demo: 'Exemple : une année inventée', project: (i) => `Projet ${i}`, others: (n) => (n ? `${n} autres projets` : 'Autres projets'),
    rhythm: 'Rythme', rhythmSub: 'Basse, accords, batterie', days: ['Lun', 'Mer', 'Ven'],
    nudge: (n) => `Tu n'entends que ${n === '1' ? 'ton seul commit public' : `tes ${n} commits publics`}.`,
    loading: 'Lecture des commits publics…', ready: (n) => `C'est prêt : ${n} commits.`,
    sampled: 'Beaucoup de commits : le morceau est composé à partir d\'un échantillon, et le total est une estimation.',
    shareDemo: 'Ceci est un exemple. Compose ton morceau pour partager le tien.', shareLink: 'Le lien rejoue le morceau à partir des commits publics.',
    shareFile: 'Le morceau entier est contenu dans le lien. Les noms de tes projets n\'y sont pas.',
    post: (t, y) => `J'écoute mon année ${y} de code. Ça donne « ${t} ».`,
    postOther: (w, t, y) => `L'année ${y} de code de ${w}, en musique : « ${t} ».`,
    copied: 'Copié', copyFail: 'Copie refusée',
    filming: (p) => `Enregistrement en cours : ${p} %. Garde cet onglet au premier plan.`, rendering: 'Enregistrement du morceau, jusqu\'à trente secondes…',
    saved: 'Fichier téléchargé.', savedWebm: 'Vidéo téléchargée en WebM. X demande du MP4 : utilise Chrome, Edge ou Safari pour l\'obtenir.',
    stopped: 'Enregistrement interrompu.', failed: 'Ce navigateur n\'a pas pu créer le fichier. Essaie avec Chrome ou Edge à jour.',
    noFile: (y) => `Aucun commit de ${y} dans ce fichier. Vérifie l'année choisie en haut de la page.`,
    badLink: 'Ce lien est incomplet. Demande à la personne de le copier à nouveau.',
    view: (t, l) => `Graphe de contributions et pistes : ${t}. ${l}.`, position: 'Position dans le morceau', linkLabel: 'Lien du morceau',
    waiting: 'Termine l\'autorisation dans la fenêtre GitHub.', reading: (p) => `Lecture de tes dépôts : ${p} %`,
    blocked: 'Ton navigateur a bloqué la fenêtre. Autorise les popups pour ce site, puis réessaie.',
    denied: 'Autorisation annulée. Rien n\'a été lu.', expired: 'La demande a expiré. Réessaie.', closed: 'La fenêtre a été fermée avant la fin. Rien n\'a été lu.',
    cut: 'Accès coupé, il ne reste que ta musique.', notCut: 'L\'accès n\'a pas pu être coupé automatiquement. Il expire seul en huit heures au plus.',
    errors: {
      network: () => 'GitHub ne répond pas. Vérifie ta connexion puis relance.',
      limit: (e) => `GitHub limite le nombre de demandes. Réessaie dans ${e.seconds} secondes.`,
      'unknown-user': () => 'GitHub ne connaît pas ce pseudo, ou son activité est masquée.',
      empty: () => 'Aucun commit public cette année-là. Change d\'année, ou ajoute tes projets privés.',
      github: (e) => `GitHub a renvoyé une erreur (${e.status}). Réessaie dans un instant.`,
    },
  },
  en: {
    play: 'Play', pause: 'Pause', other: 'Français',
    instruments: ['Flute', 'Celesta', 'Pizzicato', 'Bassoon', 'Marimba', 'Sleigh bells'],
    tonics: { 0: 'C', 2: 'D', 3: 'E flat', 5: 'F', 7: 'G', 9: 'A', 10: 'B flat' },
    forms: { nocturne: 'Nocturne', aubade: 'Aubade', promenade: 'Promenade', serenade: 'Serenade' },
    title: (f, t, m) => `${f} in ${t} ${m ? 'minor' : 'major'}`,
    line: (who, n, y) => `${who ? `${who}, ` : ''}${n} commit${n === '1' ? '' : 's'} in ${y}`,
    demo: 'Example: a made-up year', project: (i) => `Project ${i}`, others: (n) => (n ? `${n} other projects` : 'Other projects'),
    rhythm: 'Rhythm', rhythmSub: 'Bass, chords, drums', days: ['Mon', 'Wed', 'Fri'],
    nudge: (n) => `You are only hearing ${n === '1' ? 'your one public commit' : `your ${n} public commits`}.`,
    loading: 'Reading public commits…', ready: (n) => `Ready: ${n} commits.`,
    sampled: 'That is a lot of commits: the tune is built from a sample, and the total is an estimate.',
    shareDemo: 'This is an example. Compose your tune to share your own.', shareLink: 'The link replays the tune from public commits.',
    shareFile: 'The whole tune is stored in the link. Your project names are not.',
    post: (t, y) => `Listening to my ${y} in code. It sounds like “${t}”.`,
    postOther: (w, t, y) => `${w}'s ${y} in code, as music: “${t}”.`,
    copied: 'Copied', copyFail: 'Copy failed',
    filming: (p) => `Recording: ${p}%. Keep this tab in front.`, rendering: 'Recording the tune, up to thirty seconds…',
    saved: 'File downloaded.', savedWebm: 'Video downloaded as WebM. X needs MP4: use Chrome, Edge or Safari to get one.',
    stopped: 'Recording stopped.', failed: 'This browser could not create the file. Try an up-to-date Chrome or Edge.',
    noFile: (y) => `No commits from ${y} in this file. Check the year at the top of the page.`,
    badLink: 'This link is incomplete. Ask the person to copy it again.',
    view: (t, l) => `Contribution graph and tracks: ${t}. ${l}.`, position: 'Position in the tune', linkLabel: 'Tune link',
    waiting: 'Finish authorizing in the GitHub window.', reading: (p) => `Reading your repositories: ${p}%`,
    blocked: 'Your browser blocked the window. Allow popups for this site, then try again.',
    denied: 'Authorization cancelled. Nothing was read.', expired: 'The request expired. Try again.', closed: 'The window was closed before the end. Nothing was read.',
    cut: 'Access cut, only your music remains.', notCut: 'Access could not be cut automatically. It expires on its own within eight hours.',
    errors: {
      network: () => 'GitHub is not responding. Check your connection and try again.',
      limit: (e) => `GitHub limits how often we can ask. Try again in ${e.seconds} seconds.`,
      'unknown-user': () => 'GitHub does not know this username, or its activity is hidden.',
      empty: () => 'No public commits that year. Pick another year, or add your private projects.',
      github: (e) => `GitHub returned an error (${e.status}). Try again in a moment.`,
    },
  },
};

const FR = { docTitle: document.title };
document.querySelectorAll('[data-t]').forEach((el) => { FR[el.dataset.t] = el.textContent; });

export let lang = 'fr';
export let t = UI.fr;
export function setLang(next) {
  lang = next === 'en' ? 'en' : 'fr';
  t = UI[lang];
  const short = new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' });
  t.months = Array.from({ length: 12 }, (_, m) => short.format(Date.UTC(2024, m, 1)));
  const words = lang === 'en' ? EN : FR;
  document.documentElement.lang = lang;
  document.title = words.docTitle;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = words[el.dataset.t]; });
}
