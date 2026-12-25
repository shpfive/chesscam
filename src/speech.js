// Turning moves into words, and saying them out loud with the browser's
// built-in speech synthesis (works offline on iPhone and Android).

import { L, DE, LANG, deName, deTheObj } from './i18n.js';

const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** "f6" -> "F 6" so speech engines read it as a square, not a word. */
export const spokenSquare = (sq) => `${sq[0].toUpperCase()} ${sq[1]}`;

function suffix(move) {
  if (move.san.includes('#')) return ', checkmate';
  if (move.san.includes('+')) return ', check';
  return '';
}

function isFlag(move, flag, method) {
  return typeof move[method] === 'function' ? move[method]() : (move.flags || '').includes(flag);
}

/**
 * Words for a move. `instructions: true` adds what to physically do, for the
 * computer's moves that the player has to carry out on the board.
 * Returns { spoken, text }.
 */
export function describeMove(move, { instructions = false } = {}) {
  if (DE) return describeMoveDe(move, instructions);
  const rank = move.from[1];
  if (isFlag(move, 'k', 'isKingsideCastle') || isFlag(move, 'q', 'isQueensideCastle')) {
    const king = isFlag(move, 'k', 'isKingsideCastle');
    const side = king ? 'kingside' : 'queenside';
    const rookFrom = (king ? 'h' : 'a') + rank;
    const rookTo = (king ? 'f' : 'd') + rank;
    let spoken = `Castles ${side}${suffix(move)}.`;
    if (instructions) {
      spoken += ` King to ${spokenSquare(move.to)}, rook ${spokenSquare(rookFrom)} to ${spokenSquare(rookTo)}.`;
    }
    return { spoken, text: `Castles ${side} (K ${move.from}→${move.to}, R ${rookFrom}→${rookTo})` };
  }

  const piece = cap(PIECE[move.piece]);
  const verb = move.captured ? `takes ${PIECE[move.captured]} on` : 'to';
  let spoken = `${piece}, ${spokenSquare(move.from)} ${verb} ${spokenSquare(move.to)}`;
  let text = `${piece} ${move.from} ${move.captured ? '×' : '→'} ${move.to}`;
  if (isFlag(move, 'e', 'isEnPassant')) {
    const taken = move.to[0] + move.from[1];
    spoken += ', en passant';
    text += ' e.p.';
    if (instructions) spoken += `. Remove the pawn on ${spokenSquare(taken)}`;
  }
  if (move.promotion) {
    spoken += `, promotes to a ${PIECE[move.promotion]}`;
    text += ` =${PIECE[move.promotion]}`;
  }
  spoken += suffix(move) + '.';
  if (move.san.includes('#')) text += ' — checkmate';
  else if (move.san.includes('+')) text += ' — check';
  return { spoken, text };
}

/** describeMove in German: "Springer von G 1 nach F 3." */
function describeMoveDe(move, instructions) {
  const rank = move.from[1];
  const end = move.san.includes('#') ? ', schachmatt' : move.san.includes('+') ? ', Schach' : '';
  const king = isFlag(move, 'k', 'isKingsideCastle');
  if (king || isFlag(move, 'q', 'isQueensideCastle')) {
    const name = king ? 'Kurze Rochade' : 'Lange Rochade';
    const rookFrom = (king ? 'h' : 'a') + rank;
    const rookTo = (king ? 'f' : 'd') + rank;
    let spoken = `${name}${end}.`;
    if (instructions) spoken += ` König nach ${spokenSquare(move.to)}, Turm von ${spokenSquare(rookFrom)} nach ${spokenSquare(rookTo)}.`;
    return { spoken, text: `${name} (K ${move.from}→${move.to}, T ${rookFrom}→${rookTo})` };
  }
  const piece = deName(move.piece);
  let spoken = `${piece} von ${spokenSquare(move.from)} ${move.captured ? `schlägt ${deTheObj(move.captured)} auf` : 'nach'} ${spokenSquare(move.to)}`;
  let text = `${piece} ${move.from} ${move.captured ? '×' : '→'} ${move.to}`;
  if (isFlag(move, 'e', 'isEnPassant')) {
    spoken += ', en passant';
    text += ' e. p.';
    if (instructions) spoken += `. Nimm den Bauern auf ${spokenSquare(move.to[0] + move.from[1])} vom Brett`;
  }
  if (move.promotion) {
    spoken += ` und wird ${move.promotion === 'q' ? 'zur' : 'zum'} ${deName(move.promotion)}`;
    text += ` = ${deName(move.promotion)}`;
  }
  spoken += `${end}.`;
  if (move.san.includes('#')) text += ' – schachmatt';
  else if (move.san.includes('+')) text += ' – Schach';
  return { spoken, text };
}

// iOS and macOS ship joke voices and old formant voices that sound robotic;
// never pick these by default.
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley)\b/i;
// Natural-sounding voices worth preferring when present.
const GOOD = /^(ava|zoe|allison|samantha|susan|tom|evan|nathan|noelle|joelle|serena|daniel|kate|karen|moira|tessa|fiona|oliver|jamie|arthur|martha|stephanie|matilda|lee|aaron|nicky|google|anna|petra|markus|viktor|yannick|helena|martin|katja|conrad|amala|seraphina|florian)/i;

// The accent spoken by default: a British voice comes first when the device
// has one (the best-sounding of them), whatever the phone's own language.
// Without one, the most natural English voice is used.
// In German, German voices are used instead.
export const VOICE_LANG = L('en-GB', 'de-DE');

/** Is this voice in the default accent (en-GB, or en_GB on Android)? */
export const inVoiceLang = (v, lang = VOICE_LANG) => (v?.lang || '').replace('_', '-').toLowerCase() === lang.toLowerCase();

/** How good a voice is likely to sound: higher is better, below 0 is a joke voice. */
export function voiceScore(v) {
  if (!v?.lang?.toLowerCase().startsWith(LANG)) return -100;
  const id = `${v.voiceURI || ''} ${v.name || ''}`.toLowerCase();
  let s = 0;
  if (NOVELTY.test(v.name || '')) s -= 50;
  if (/premium/.test(id)) s += 30;
  else if (/enhanced|erweitert|neural|natural/.test(id)) s += 20;
  else if (/compact|eloquence/.test(id)) s -= 5;
  if (GOOD.test(v.name || '')) s += 10;
  if (v.default) s += 2;
  if (v.localService) s += 1; // works offline
  return s;
}

/** Voices in the app's language, those in `lang` first, each best first, leaving out joke voices (unless that's all there is). */
export function rankVoices(voices, lang = VOICE_LANG) {
  const ranked = voices
    .map((v) => ({ v, s: voiceScore(v), m: inVoiceLang(v, lang) ? 1 : 0 }))
    .filter(({ s }) => s > -100)
    .sort((a, b) => b.m - a.m || b.s - a.s || a.v.name.localeCompare(b.v.name));
  const serious = ranked.filter(({ s }) => s > -20);
  return (serious.length ? serious : ranked).map(({ v }) => v);
}

/** "Ava (Premium)" style label for the picker. */
export function voiceLabel(v) {
  const id = `${v.voiceURI} ${v.name}`.toLowerCase();
  const tier = /premium/.test(id) ? 'Premium' : /enhanced|erweitert/.test(id) ? L('Enhanced', 'Erweitert') : '';
  const name = v.name.replace(/\s*\((enhanced|erweitert|premium)\)/i, '');
  return `${name}${tier ? ` (${tier})` : ''} · ${v.lang}`;
}

export class Speaker extends EventTarget {
  constructor({ voiceURI = null } = {}) {
    super();
    this.enabled = 'speechSynthesis' in window;
    this.voice = null;
    this.voices = [];
    this.preferred = voiceURI;
    this.unlocked = false;
    if (this.enabled) {
      const load = () => {
        this.voices = rankVoices(speechSynthesis.getVoices());
        this.pick();
        this.dispatchEvent(new Event('voices'));
      };
      load();
      speechSynthesis.addEventListener?.('voiceschanged', load);
    }
  }

  pick() {
    this.voice = this.voices.find((v) => v.voiceURI === this.preferred) || this.voices[0] || null;
  }

  /** Use this voice (by voiceURI); null goes back to the best available. */
  setVoice(voiceURI) {
    this.preferred = voiceURI || null;
    this.pick();
  }

  /** iOS only allows speech after a tap; call this from a tap handler once. */
  unlock() {
    if (!this.enabled || this.unlocked) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
    this.unlocked = true;
  }

  say(text, { interrupt = true } = {}) {
    if (!this.enabled || !text) return;
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (this.voice) {
      u.voice = this.voice;
      u.lang = this.voice.lang;
    } else {
      u.lang = VOICE_LANG; // voices not listed yet: ask for the accent anyway
    }
    u.rate = 1;
    speechSynthesis.speak(u);
  }
}
