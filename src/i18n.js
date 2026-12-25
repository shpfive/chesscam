// Languages: English and German. German is used when the phone is set to it,
// or when it's picked under Settings; ?lang=de or ?lang=en in the address
// overrides both. The language is fixed while the page is open: picking
// another one reloads it.
//
// In the code, a text is written in both languages side by side:
// L('Your move', 'Du bist am Zug'). The texts in index.html are translated
// from the list in i18n-page.js.

import { STORAGE_PREFIX } from './config.js';

const KEY = `${STORAGE_PREFIX}language`;

/** The language picked in Settings: 'de', 'en', or '' to follow the phone. */
export function chosenLanguage() {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    return v === 'de' || v === 'en' ? v : '';
  } catch {
    return '';
  }
}

export function chooseLanguage(lang) {
  try {
    if (lang) localStorage.setItem(KEY, lang);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}

function detect() {
  const asked = new URLSearchParams(globalThis.location?.search || '').get('lang');
  if (asked === 'de' || asked === 'en') return asked;
  return chosenLanguage() || (/^de\b/i.test(globalThis.navigator?.language || '') ? 'de' : 'en');
}

export const LANG = detect();
export const DE = LANG === 'de';

/** The text for the language in use. */
export const L = (en, de) => (DE ? de : en);

// ---------------------------------------------------- German chess words

const NOUN = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };

/** Bauer, Dame… */
export const deName = (type) => NOUN[type] || 'Figur';
const feminine = (type) => !NOUN[type] || type === 'q';

/** "der Bauer", "die Dame"; with a colour ('w' or 'b') "der weiße Bauer". */
export const deThe = (type, color) => `${feminine(type) ? 'die' : 'der'} ${color ? (color === 'w' ? 'weiße ' : 'schwarze ') : ''}${deName(type)}`;

/** The same as an object: "den Bauern", "die weiße Dame". */
export function deTheObj(type, color) {
  const f = feminine(type);
  const adj = color ? `${color === 'w' ? 'weiße' : 'schwarze'}${f ? '' : 'n'} ` : '';
  return `${f ? 'die' : 'den'} ${adj}${deName(type)}${type === 'p' ? 'n' : ''}`;
}

/** "Weiß" / "Schwarz". */
export const deSide = (color) => (color === 'w' ? 'Weiß' : 'Schwarz');

/** A move as shown on screen: Nf3 -> Sf3 in German. (Game records keep the English letters, as PGN requires.) */
export const showSan = (san) => (DE ? san.replace(/[NBRQ]/g, (c) => ({ N: 'S', B: 'L', R: 'T', Q: 'D' })[c]) : san);

/** A player's name from a game record; only the default names are translated. */
export const showPlayer = (name) => (DE ? { White: 'Weiß', Black: 'Schwarz', Player: 'Spieler' }[name] || name : name);
