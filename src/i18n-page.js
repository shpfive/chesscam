// The texts of index.html in German. Looked up by the English text, so
// index.html stays readable; anything missing here simply stays English
// (tests/i18n.test.js lists what's missing).

import { DE } from './i18n.js';

// Whole elements with markup inside: selector -> German HTML.
export const BLOCKS = {
  '.tips ol li:nth-child(1)':
    'Stell das Handy auf ein Stativ <strong>seitlich</strong> neben das Brett, auf Höhe der Brettmitte, mit Blick schräg nach unten (etwa 45–55°, wie von einem Stuhl an der Seite). Hochformat ist in Ordnung. Die App startet mit dem weitesten Objektiv (0,5× beim iPhone), damit das Brett auch aus der Nähe ganz ins Bild passt. Ein anderes kannst du beim Einrichten unter <em>Kamera</em> wählen.',
  '.tips ol li:nth-child(4)': 'Handy und Brett sollten während der Partie stillstehen. Wenn etwas verrutscht, tippe auf <em>Brett neu suchen</em>.',
  '.tips ol li:nth-child(5)':
    'Safari und Chrome funktionieren beide, auf iPhone und Android. Für den Vollbildmodus wähle im Teilen- oder ⋮-Menü des Browsers <em>Zum Home-Bildschirm</em> (Android: <em>Zum Startbildschirm hinzufügen</em>).',
  '#voice-tip':
    'Für eine natürlichere Stimme auf dem iPhone lade eine deutsche Stimme mit dem Zusatz <em>Premium</em> oder <em>Erweitert</em>: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Deutsch. Öffne danach die App neu und prüfe, ob sie hier ausgewählt ist.',
  '#share-section > p':
    'Was gesendet wird: ein Foto des Bretts zu Beginn der Partie und nach jedem Zug sowie vor und nach jedem Zug, bei dem die Kamera unsicher war. Die Fotos sind auf das Brett und die Figuren zugeschnitten. Dazu kommen die Stellung, die Messwerte der Kamera, Handy- und Browsertyp, Bildschirm- und Kameraauflösung und wie die App lief (zum Beispiel, ob die Seite neu geladen wurde). Kein Name, kein Konto. Die Fotos gehen in den privaten Speicher des Entwicklers, dienen nur der Verbesserung von KnightVision, und das Senden endet, sobald du es hier ausschaltest. Deine Foto-ID ist <strong id="share-id"></strong>: Gib sie an, wenn deine Fotos gelöscht werden sollen.',
};

export const TEXTS = {
  'Sharing': 'Teilen an',
  'Engine loading…': 'Schachcomputer lädt …',
  "Play on a real chessboard. Your phone's camera reads every move.": 'Spiel auf einem echten Schachbrett. Die Handykamera erkennt jeden Zug.',
  'New game': 'Neue Partie',
  'Opponent': 'Gegner',
  'Computer': 'Computer',
  'Another person': 'Mitspieler',
  'Online': 'Online',
  'Or start a game of your own:': 'Oder starte eine eigene Partie:',
  'You play': 'Du spielst',
  'White': 'Weiß',
  'Black': 'Schwarz',
  'Random': 'Zufall',
  'Computer strength': 'Spielstärke des Computers',
  'The app watches the board, checks every move is legal, and records the game.': 'Die App beobachtet das Brett, prüft, ob jeder Zug erlaubt ist, und zeichnet die Partie auf.',
  'Your name': 'Dein Name',
  'Play someone at their own board, anywhere. You get a code to send them; your phone reads your moves and tells you theirs.': 'Spiel gegen jemanden an einem anderen Brett, egal wo. Du bekommst einen Code zum Verschicken. Dein Handy erkennt deine Züge und sagt dir die deines Gegners an.',
  'Read my moves back to me': 'Meine Züge vorlesen',
  'Set up the camera': 'Kamera einrichten',
  'Resume game': 'Partie fortsetzen',
  'Joining someone’s game?': 'Einer Partie beitreten?',
  'Join': 'Beitreten',
  'Try the simulator': 'Simulator ausprobieren',
  'Setting up the phone': 'Handy aufstellen',
  'Even, bright light works best. Avoid strong shadows falling across the board.': 'Am besten funktioniert helles, gleichmäßiges Licht. Vermeide starke Schatten auf dem Brett.',
  "Set the pieces up in the starting position. The app finds the board by itself; if the grid doesn't line up, drag the four corner markers onto the corners of the playing area.": 'Stell die Figuren in der Grundstellung auf. Die App findet das Brett von selbst. Wenn das Gitter nicht passt, zieh die vier Markierungen auf die Ecken der Spielfläche.',
  'If the screen dims or locks during a game, turn off Auto-Lock while you play.': 'Wenn der Bildschirm während der Partie dunkel wird oder sich sperrt, schalte die automatische Sperre solange aus.',
  'Settings': 'Einstellungen',
  'Language / Sprache': 'Sprache / Language',
  'Same as the phone': 'Wie das Handy',
  'Voice': 'Stimme',
  'Test': 'Testen',
  'Help improve KnightVision': 'KnightVision verbessern',
  'KnightVision learned to recognise pieces from photos of one chess set. Sharing photos of yours teaches it more sets, boards, lighting and phones.': 'KnightVision hat die Figuren anhand von Fotos eines einzigen Schachspiels gelernt. Mit Fotos von deinem lernt es weitere Figuren, Bretter, Lichtverhältnisse und Handys kennen.',
  'Share board photos': 'Brettfotos teilen',
  'Rather share them by hand?': 'Lieber von Hand teilen?',
  'Keep photos on this phone instead (the start of each game and any move the camera wasn’t sure about), and send them as one .zip file when you like. AirDrop works. About 150 KB per move; at most 40 moves (6 MB) are kept, oldest dropped first.': 'Behalte die Fotos stattdessen auf diesem Handy (den Beginn jeder Partie und jeden Zug, bei dem die Kamera unsicher war) und schick sie bei Gelegenheit als eine .zip-Datei. AirDrop funktioniert. Etwa 150 KB pro Zug; höchstens 40 Züge (6 MB) werden behalten, die ältesten fallen zuerst weg.',
  'Keep photos on this phone': 'Fotos auf diesem Handy behalten',
  'Share saved photos (.zip)': 'Gespeicherte Fotos teilen (.zip)',
  'Delete saved': 'Gespeicherte löschen',
  'Saved games': 'Gespeicherte Partien',
  'Finished games are saved here as PGN.': 'Beendete Partien werden hier als PGN gespeichert.',
  'Send the code': 'Code senden',
  'Set up the pieces in the starting position.': 'Stell die Figuren in der Grundstellung auf.',
  'Camera': 'Kamera',
  'Zoom': 'Zoom',
  'Rotate board ↻': 'Brett drehen ↻',
  'Find board': 'Brett suchen',
  'Start': 'Start',
  'Your move': 'Du bist am Zug',
  'Allow': 'Erlauben',
  'No': 'Nein',
  'Set the pieces to match the board below.': 'Stell die Figuren so auf wie auf dem Brett unten.',
  'Board matches': 'Brett stimmt',
  'Waiting for you to make the computer’s move…': 'Führe jetzt den Zug des Computers auf dem Brett aus …',
  'I’ve made it': 'Zug ausgeführt',
  'Sharing photos of this set helps KnightVision learn it. Only photos of the board are sent (see Settings on the home screen).': 'Mit Fotos von diesen Figuren lernt KnightVision sie kennen. Es werden nur Fotos vom Brett gesendet (siehe Einstellungen auf der Startseite).',
  'Share photos of this set': 'Fotos dieser Figuren teilen',
  'OK': 'OK',
  'Kings in the centre.': 'Könige in der Mitte.',
  'Confirm result': 'Ergebnis bestätigen',
  'Keep playing': 'Weiterspielen',
  'Which move was that?': 'Welcher Zug war das?',
  'Say again': 'Nochmal',
  'Enter move': 'Zug eingeben',
  'Undo move': 'Zug zurück',
  'Re-find board': 'Brett neu suchen',
  'End game': 'Beenden',
  'Promote to': 'Umwandeln in',
  'Queen': 'Dame',
  'Rook': 'Turm',
  'Bishop': 'Läufer',
  'Knight': 'Springer',
  'End the game': 'Partie beenden',
  'White resigns': 'Weiß gibt auf',
  'Black resigns': 'Schwarz gibt auf',
  'Draw agreed': 'Remis vereinbart',
  'Resign': 'Aufgeben',
  'Offer a draw': 'Remis anbieten',
  'Game over': 'Partie beendet',
  'Copy': 'Kopieren',
  'Share': 'Teilen',
  'Download .pgn': '.pgn herunterladen',
  'Analyse on Lichess': 'Auf Lichess analysieren',
  'Delete': 'Löschen',
  'Set the pieces up again for a new game; it starts by itself once the camera sees the starting position.': 'Stell die Figuren für eine neue Partie wieder auf. Sie startet von selbst, sobald die Kamera die Grundstellung sieht.',
  'New game now': 'Jetzt neue Partie',
  'Close': 'Schließen',
  // title, aria-label, placeholder and data-tip attributes
  'Back to start': 'Zurück zum Start',
  'Sharing board photos': 'Brettfotos werden geteilt',
  'Chess engine status': 'Status des Schachcomputers',
  'Name (optional)': 'Name (optional)',
  'Optional, shown to your opponent': 'Optional, sieht dein Gegner',
  'Code, like QX7-K2M': 'Code, z. B. QX7-K2M',
  'Game controls': 'Spielsteuerung',
  'Repeat what the app last said': 'Die letzte Ansage wiederholen',
  'Tap a move in on the board below, if the camera missed it': 'Einen Zug unten auf dem Brett eintippen, falls die Kamera ihn verpasst hat',
  'Take back the last move': 'Den letzten Zug zurücknehmen',
  'The phone or board moved: line the grid up again': 'Handy oder Brett wurde bewegt: Gitter neu ausrichten',
  'Record a win, loss or draw (asks first)': 'Sieg, Niederlage oder Remis eintragen (mit Rückfrage)',
  'Game record (PGN)': 'Partieaufzeichnung (PGN)',
  "Open this game on Lichess's analysis board (nothing is uploaded or saved)": 'Diese Partie auf dem Analysebrett von Lichess öffnen (nichts wird hochgeladen oder gespeichert)',
};

const ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'data-tip'];
const SAME = new Set(['KnightVision', 'Knight Vision', '‹', 'Deutsch', 'English']);

/** Put a page's texts into German. Returns the texts it has no German for. */
export function translatePage(doc) {
  const missing = new Set();
  const done = [];
  for (const [selector, html] of Object.entries(BLOCKS)) {
    const el = doc.querySelector(selector);
    if (el) {
      el.innerHTML = html;
      done.push(el);
    } else missing.add(selector);
  }
  const lookup = (text) => {
    const key = text.replace(/\s+/g, ' ').trim();
    if (!key || SAME.has(key)) return null;
    if (key in TEXTS) return text.replace(text.trim(), () => TEXTS[key]);
    missing.add(key);
    return null;
  };
  const walker = doc.createTreeWalker(doc.body, 4 /* text */);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const el = node.parentElement;
    if (el.closest('script, .hero-name') || done.some((d) => d.contains(el))) continue;
    const de = lookup(node.data);
    if (de !== null) node.data = de;
  }
  for (const el of doc.body.querySelectorAll(ATTRIBUTES.map((a) => `[${a}]`).join(','))) {
    for (const a of ATTRIBUTES) {
      const de = el.hasAttribute(a) ? lookup(el.getAttribute(a)) : null;
      if (de !== null) el.setAttribute(a, de);
    }
  }
  doc.documentElement.lang = 'de';
  return [...missing];
}

// (Only in the app itself, not on the test pages.)
if (DE && globalThis.document?.getElementById('screen-home')) translatePage(document);
