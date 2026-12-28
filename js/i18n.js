// Le français est dans la page ; l'anglais remplace.
const EN = {
  docTitle: 'Git de Barbarie: your commits as music',
  lead: 'Your year of commits becomes a punched card, and the barrel organ plays it. A week is a bar, a day is a beat.',
  user: 'GitHub username', userError: 'Enter a GitHub username: letters, digits and hyphens.', year: 'Year', compose: 'Compose',
  crank: 'Grab the crank to turn it yourself: the music follows your speed.',
  band: 'The band', share: 'Share', toX: 'Post on X', toBsky: 'Post on Bluesky', copyLink: 'Copy link', native: 'Other apps',
  files: 'Take the tune with you', video: '30-second video', image: 'Poster of the year', wav: 'Full tune (WAV)',
  privTitle: 'Are your repos private?',
  priv1: 'GitHub only shows your public commits here. To play the others too, run this command in the folder that contains your projects: it writes your commit dates to a file.',
  priv2: 'Your browser reads the file and sends it nowhere. It holds folder names and dates, never code or messages.',
  pick: 'Choose commits.txt', copySh: 'Copy the Bash command', copyPs: 'Copy the PowerShell command',
  howTitle: 'How the organ reads your year',
  h1t: 'Your projects are the instruments', h1: 'The busiest gets the flute, the next four get celesta, pizzicato, bassoon and marimba. All the others share the sleigh bells.',
  h2t: 'The hour sets the pitch', h2: 'Night commits sound low, evening ones high. Afternoons and evenings land off the beat.',
  h3t: 'Nights turn it minor', h3: 'A month with more night work than your yearly average changes mode. It goes back to major when you sleep better.',
  h4t: 'Intensity calls in the brass band', h4: 'A quiet week only has a bass line. A busy one gets chords, then bass drum and cymbals.',
  h5t: 'You can hear the breaks', h5: 'With no commits, only a drone remains. After two weeks, the silence is folded into the card.',
  privacy: 'No account, no cookies, no analytics. The site queries the public GitHub API straight from your browser and forgets everything when you close the page.',
  source: 'View the code', unaffiliated: 'Independent project, not affiliated with GitHub.',
};

const UI = {
  fr: {
    play: 'Jouer', pause: 'Pause', other: 'English',
    instruments: ['Flûte', 'Célesta', 'Pizzicato', 'Basson', 'Marimba', 'Grelots'],
    months: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
    tonics: { 0: 'do', 2: 'ré', 3: 'mi bémol', 5: 'fa', 7: 'sol', 9: 'la', 10: 'si bémol' },
    forms: { nocturne: 'Nocturne', aubade: 'Aubade', promenade: 'Promenade', serenade: 'Sérénade' },
    title: (f, t, m) => `${f} en ${t} ${m ? 'mineur' : 'majeur'}`,
    line: (who, n, y) => `${who ? `${who}, ` : ''}${n} commit${n === '1' ? '' : 's'} en ${y}`,
    demo: 'Carton de démonstration', project: (i) => `Projet ${i}`, others: (n) => (n ? `${n} autres projets` : 'Autres projets'),
    bandDemo: 'Ce carton est inventé. Entre ton pseudo pour entendre le tien.', bandIntro: 'Décoche un projet pour le faire taire.',
    silence: (n) => `${n} semaine${n > 1 ? 's' : ''} de silence repliée${n > 1 ? 's' : ''}`,
    loading: 'Lecture des commits publics…', ready: (n) => `C'est prêt : ${n} commits.`,
    sampled: 'Beaucoup de commits : le morceau est composé à partir d\'un échantillon, et le total est une estimation.',
    shareDemo: 'Compose ton morceau pour partager le tien. En attendant, ces boutons font connaître l\'orgue.', shareLink: 'Le lien rejoue le morceau à partir des commits publics.',
    shareFile: 'Le morceau entier est contenu dans le lien. Les noms de tes projets n\'y sont pas.',
    post: (t, y) => `Mon année ${y} de commits, jouée à l'orgue de Barbarie : « ${t} »`,
    postOther: (w, t, y) => `L'année ${y} de commits de ${w}, jouée à l'orgue de Barbarie : « ${t} »`,
    copied: 'Copié', copyFail: 'Copie refusée',
    filming: (p) => `Enregistrement en cours : ${p} %. Garde cet onglet au premier plan.`, rendering: 'Enregistrement du morceau, jusqu\'à trente secondes…',
    saved: 'Fichier téléchargé.', savedWebm: 'Vidéo téléchargée en WebM. X demande du MP4 : utilise Chrome, Edge ou Safari pour l\'obtenir.',
    stopped: 'Enregistrement interrompu.', failed: 'Ce navigateur n\'a pas pu créer le fichier. Essaie avec Chrome ou Edge à jour.',
    noFile: (y) => `Aucun commit de ${y} dans ce fichier. Vérifie l'année choisie en haut de la page.`,
    badLink: 'Ce lien est incomplet. Demande à la personne de le copier à nouveau.',
    card: (t, l) => `Carton perforé : ${t}. ${l}.`, position: 'Position dans le morceau', linkLabel: 'Lien du morceau',
    errors: {
      network: () => 'GitHub ne répond pas. Vérifie ta connexion puis relance.',
      limit: (e) => `GitHub limite le nombre de demandes. Réessaie dans ${e.seconds} secondes.`,
      'unknown-user': () => 'GitHub ne connaît pas ce pseudo, ou son activité est masquée.',
      empty: () => 'Aucun commit public cette année-là. Change d\'année, ou joue tes dépôts privés plus bas.',
      github: (e) => `GitHub a renvoyé une erreur (${e.status}). Réessaie dans un instant.`,
    },
  },
  en: {
    play: 'Play', pause: 'Pause', other: 'Français',
    instruments: ['Flute', 'Celesta', 'Pizzicato', 'Bassoon', 'Marimba', 'Sleigh bells'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    tonics: { 0: 'C', 2: 'D', 3: 'E flat', 5: 'F', 7: 'G', 9: 'A', 10: 'B flat' },
    forms: { nocturne: 'Nocturne', aubade: 'Aubade', promenade: 'Promenade', serenade: 'Serenade' },
    title: (f, t, m) => `${f} in ${t} ${m ? 'minor' : 'major'}`,
    line: (who, n, y) => `${who ? `${who}, ` : ''}${n} commit${n === '1' ? '' : 's'} in ${y}`,
    demo: 'Demo card', project: (i) => `Project ${i}`, others: (n) => (n ? `${n} other projects` : 'Other projects'),
    bandDemo: 'This card is made up. Enter your username to hear yours.', bandIntro: 'Untick a project to silence it.',
    silence: (n) => `${n} silent week${n > 1 ? 's' : ''} folded away`,
    loading: 'Reading public commits…', ready: (n) => `Ready: ${n} commits.`,
    sampled: 'That is a lot of commits: the tune is built from a sample, and the total is an estimate.',
    shareDemo: 'Compose your tune to share it. Until then, these buttons spread the word about the organ.', shareLink: 'The link replays the tune from public commits.',
    shareFile: 'The whole tune is stored in the link. Your project names are not.',
    post: (t, y) => `My ${y} in commits, played on a barrel organ: “${t}”`,
    postOther: (w, t, y) => `${w}'s ${y} in commits, played on a barrel organ: “${t}”`,
    copied: 'Copied', copyFail: 'Copy failed',
    filming: (p) => `Recording: ${p}%. Keep this tab in front.`, rendering: 'Recording the tune, up to thirty seconds…',
    saved: 'File downloaded.', savedWebm: 'Video downloaded as WebM. X needs MP4: use Chrome, Edge or Safari to get one.',
    stopped: 'Recording stopped.', failed: 'This browser could not create the file. Try an up-to-date Chrome or Edge.',
    noFile: (y) => `No commits from ${y} in this file. Check the year at the top of the page.`,
    badLink: 'This link is incomplete. Ask the person to copy it again.',
    card: (t, l) => `Punched card: ${t}. ${l}.`, position: 'Position in the tune', linkLabel: 'Tune link',
    errors: {
      network: () => 'GitHub is not responding. Check your connection and try again.',
      limit: (e) => `GitHub limits how often we can ask. Try again in ${e.seconds} seconds.`,
      'unknown-user': () => 'GitHub does not know this username, or its activity is hidden.',
      empty: () => 'No public commits that year. Pick another year, or play your private repos below.',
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
  const words = lang === 'en' ? EN : FR;
  document.documentElement.lang = lang;
  document.title = words.docTitle;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = words[el.dataset.t]; });
}
