// Which move was played, from what the square classifier sees.
//
// The classifier gives, for every square, how likely it is to be empty or to
// hold a white or a black piece. Every legal move leaves a known pattern of
// empty / white / black, so each candidate is scored by how well its pattern
// fits (the sum of the log-probabilities of its pattern, in nats). The
// candidates are the legal moves, a move and a reply (two players), the
// kings-in-the-centre result signals, the other side's moves (out of turn)
// and "nothing moved". A capture can't be confused with the reverse capture
// here: the colour on the square tells them apart.
//
// When no legal move fits (an illegal move, two pieces moved, or the board
// out of step with the game), explainBoard() says what the camera sees and,
// for castling, why it isn't allowed.

import { Chess } from '../../vendor/chessjs/chess.js';
import { SQUARES } from './geometry.js';
import { buildCandidates, kingSignalCandidates, placementFromFen } from './matcher.js';
import { L, DE, deName, deThe, deTheObj, deSide } from '../i18n.js';

export const EMPTY = 0;
export const WHITE = 1;
export const BLACK = 2;
const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** Placement (64 piece codes, '' = empty) -> 0 empty / 1 white / 2 black per square. */
export function occupancy(placement) {
  const out = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const p = placement[i];
    out[i] = !p ? EMPTY : p === p.toUpperCase() ? WHITE : BLACK;
  }
  return out;
}

/**
 * Self-check on a known position (the starting position when a game starts):
 * which squares the classifier doesn't clearly see as the game has them.
 * { unclear: squares below cfg.checkSure, misread: squares it reads as
 * something else, ok: fewer than cfg.checkUnclear unclear }.
 */
export function checkPosition(fen, probs, cfg) {
  const occ = occupancy(placementFromFen(fen));
  const unclear = [];
  const misread = [];
  for (let i = 0; i < 64; i++) {
    const q = [probs[i * 3], probs[i * 3 + 1], probs[i * 3 + 2]];
    if (q[occ[i]] < cfg.checkSure) unclear.push(SQUARES[i]);
    if (q.indexOf(Math.max(...q)) !== occ[i]) misread.push(SQUARES[i]);
  }
  return { unclear, misread, ok: unclear.length < cfg.checkUnclear };
}

/** The warning shown when the self-check fails. */
export function describeCheck({ unclear }) {
  const list = unclear.length > 6 ? `${unclear.slice(0, 6).join(', ')}…` : unclear.join(', ');
  if (DE) {
    return (
      `KnightVision erkennt ${unclear.length} der 64 Felder nicht eindeutig (${list}). ` +
      'Vielleicht sind die Figuren, das Licht oder der Kamerawinkel ungewohnt. Dann fragt die App öfter nach oder liest einen Zug falsch. ' +
      'Prüfe, ob diese Felder mit dem Bildschirm übereinstimmen. Gleichmäßiges Licht und eine etwas höhere Kamera helfen.'
    );
  }
  return (
    `KnightVision can’t clearly see ${unclear.length} of the 64 squares (${list}). ` +
    'This set, the light or the camera angle may be new to it, so it may ask about more moves, or misread one. ' +
    'Check those squares match the screen. Even light and a slightly higher camera can help.'
  );
}

/**
 * The classifier's view with the steady squares held to what they held
 * before (occ): a square the change detector saw no change on (below
 * MODEL.steadyBelow) AND that the classifier still sees as the game has it
 * almost certainly didn't change. Where the two disagree (the change detector
 * missed a piece leaving, or the classifier is fooled by a tall piece in
 * front), the classifier's view counts as usual. A piece is only held where
 * the classifier is also fairly sure of it (MODEL.steadyPieceSure): a square
 * hidden behind a tall piece shows no change when its own piece leaves.
 * Returns probs itself when there's no change map.
 */
export function steadied(probs, occ, change, cfg) {
  if (!change || !cfg.steadyWeight) return probs;
  const w = cfg.steadyWeight;
  const out = Float32Array.from(probs);
  for (let i = 0; i < 64; i++) {
    if ((change[SQUARES[i]] ?? 1) >= cfg.steadyBelow) continue;
    const q = [probs[i * 3], probs[i * 3 + 1], probs[i * 3 + 2]];
    if (q.indexOf(Math.max(...q)) !== occ[i]) continue;
    if (occ[i] !== 0 && q[occ[i]] < (cfg.steadyPieceSure ?? 0)) continue;
    for (let c = 0; c < 3; c++) out[i * 3 + c] = (1 - w) * probs[i * 3 + c] + (c === occ[i] ? w : 0);
  }
  return out;
}

export function logProbs(probs) {
  const out = new Float32Array(probs.length);
  for (let i = 0; i < probs.length; i++) out[i] = Math.log(Math.min(1, Math.max(1e-4, probs[i])));
  return out;
}

/** How well an occupancy pattern fits the classifier's view (higher is better, 0 is perfect). */
export function fit(logp, occ) {
  let s = 0;
  for (let i = 0; i < 64; i++) s += logp[i * 3 + occ[i]];
  return s;
}

/** The best any pattern could fit: every square as the classifier sees it. */
export function freeFit(logp) {
  let s = 0;
  for (let i = 0; i < 64; i++) s += Math.max(logp[i * 3], logp[i * 3 + 1], logp[i * 3 + 2]);
  return s;
}

/**
 * Squares the classifier is fairly sure differ from a placement:
 * [{ square, was, now, p, piece }]. only(square) limits it to some squares.
 */
export function seenChanges(probs, placement, minP = 0.7, only = () => true) {
  const occ = occupancy(placement);
  const out = [];
  for (let i = 0; i < 64; i++) {
    if (!only(SQUARES[i])) continue;
    const q = [probs[i * 3], probs[i * 3 + 1], probs[i * 3 + 2]];
    const now = q.indexOf(Math.max(...q));
    if (now !== occ[i] && q[now] >= minP) out.push({ square: SQUARES[i], was: occ[i], now, p: q[now], piece: placement[i] });
  }
  return out;
}

/** Legal moves for the side NOT to move, as candidate groups marked `other`. */
function otherSideCandidates(fen) {
  const parts = fen.split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  let flipped;
  try {
    flipped = new Chess(parts.join(' '));
  } catch {
    return []; // e.g. the side to move is in check, so the other side can't move
  }
  return buildCandidates(flipped.fen(), flipped.moves({ verbose: true })).map((g) => ({ ...g, other: true }));
}

/**
 * Read the move.
 *   fen, legal, followUps: as for buildCandidates (legal = moves allowed now)
 *   probs: Float32Array(192) from SquareModel.classify
 *   expectedKey: the computer's announced move (from+to), if any
 *   changeKey: the change detector's confident reading (a tie-break), if any
 *   change: how much each square changed ({ a1: 0..1 }), if known; only
 *           squares that visibly changed can show a reading is wrong (the
 *           classifier's occasional mistakes on hidden squares don't move),
 *           and squares that didn't change and still look as the game has
 *           them hold what they held (see steadied)
 * Returns { status, best?, move?, candidates, seen, margin, contradictions }:
 *   'confident'    best is the move (group) played
 *   'out-of-turn'  move is the other side's move (chess.js verbose move)
 *   'none'         nothing moved
 *   'uncertain'    candidates are the likely moves, best first
 *   'unexplained'  no legal move fits; seen says what changed
 */
export function readBoard({ fen, legal, followUps = null, probs, expectedKey = null, changeKey = null, change = null }, cfg) {
  const before = placementFromFen(fen);
  const logp = logProbs(steadied(probs, occupancy(before), change, cfg));
  const changed = change ? (sq) => (change[sq] ?? 0) >= cfg.changedMin : () => true;
  const contradictions = (g) => {
    const occ = occupancy(g.after);
    let n = 0;
    for (let i = 0; i < 64; i++) {
      const q = [probs[i * 3], probs[i * 3 + 1], probs[i * 3 + 2]];
      if (changed(SQUARES[i]) && Math.max(...q) >= cfg.sure && q[occ[i]] <= cfg.contradict) n++;
    }
    return n;
  };
  const none = { key: 'none', none: true, after: before, plies: 0, options: [] };
  const all = [none, ...buildCandidates(fen, legal, followUps), ...kingSignalCandidates(fen), ...otherSideCandidates(fen)];
  for (const g of all) g.fit = fit(logp, occupancy(g.after)) - cfg.twoPlyPenalty * Math.max(0, (g.plies || 1) - 1);
  all.sort((a, b) => b.fit - a.fit);
  const [top, second] = all;
  const margin = top.fit - (second ? second.fit : -Infinity);
  const own = all.filter((g) => !g.none && !g.other);
  const base = {
    margin,
    contradictions: contradictions(top),
    candidates: own.slice(0, 4),
    seen: seenChanges(probs, before, cfg.seenMin, changed),
    top,
  };
  const need = (g) => (g.key === expectedKey ? cfg.expectedMargin : cfg.acceptMargin);
  // Even the best reading leaves changed squares unexplained: no legal move fits.
  if (base.contradictions >= cfg.unexplainedSquares) return { ...base, status: 'unexplained' };
  if (top.none) {
    // Nothing moved, unless a square that visibly changed says otherwise (a
    // piece taken off, or one put down): then no move explains the board.
    if (margin >= cfg.noneMargin) return { ...base, status: base.contradictions ? 'unexplained' : 'none' };
  } else if (margin >= need(top)) {
    if (top.other) return { ...base, status: 'out-of-turn', move: top.options[0][0] };
    return { ...base, status: 'confident', best: top };
  }
  // The picture can't separate the leaders (e.g. Nf3 and f3 both leave a white
  // piece on f3): if the change detector is sure of one of them, take it.
  if (changeKey) {
    const g = own.find((x) => x.key === changeKey);
    if (g && top.fit - g.fit < need(g) && contradictions(g) < cfg.unexplainedSquares) return { ...base, status: 'confident', best: g, tieBreak: true };
  }
  return { ...base, status: 'uncertain', best: own[0] || null };
}

// ------------------------------------------------------------ explaining

const nameAt = (placement, sq) => {
  const p = placement[SQUARES.indexOf(sq)];
  return p ? PIECE[p.toLowerCase()] : 'piece';
};
const colourName = (c) => (c === WHITE ? 'white' : 'black');
const spokenSq = (sq) => `${sq[0].toUpperCase()} ${sq[1]}`;
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${L('and', 'und')} ${items[items.length - 1]}`);

/** Why `color` can't castle on `side` ('k' or 'q') in this position, or null if it can. */
function castlingProblem(chess, color, side) {
  if (DE) return castlingProblemDe(chess, color, side);
  const rank = color === 'w' ? '1' : '8';
  const opp = color === 'w' ? 'b' : 'w';
  const wing = side === 'k' ? 'kingside' : 'queenside';
  if (!chess.getCastlingRights(color)[side]) {
    return { text: `can't castle ${wing} any more: the king or that rook has already moved` };
  }
  for (const f of side === 'k' ? ['f', 'g'] : ['b', 'c', 'd']) {
    const p = chess.get(f + rank);
    if (p) return { text: `can't castle ${wing}: the ${PIECE[p.type]} on ${f + rank} is in the way`, spoken: `the ${PIECE[p.type]} on ${spokenSq(f + rank)} is in the way` };
  }
  const by = (sq) => chess.attackers(sq, opp).map((a) => ({ sq: a, name: PIECE[chess.get(a).type] }));
  const kingSq = 'e' + rank;
  const inCheck = by(kingSq);
  if (inCheck.length) return { text: `can't castle out of check (the ${inCheck[0].name} on ${inCheck[0].sq} gives check)`, spoken: `you can't castle out of check` };
  for (const f of side === 'k' ? ['f', 'g'] : ['d', 'c']) {
    const a = by(f + rank);
    if (a.length) {
      const through = (side === 'k' ? 'f' : 'd') === f;
      const what = through ? `castle through check: the ${a[0].name} on ${a[0].sq} attacks ${f + rank}` : `castle into check: the ${a[0].name} on ${a[0].sq} attacks ${f + rank}`;
      const said = through
        ? `you can't castle through check. The ${a[0].name} on ${spokenSq(a[0].sq)} attacks ${spokenSq(f + rank)}`
        : `you can't castle into check. The ${a[0].name} on ${spokenSq(a[0].sq)} attacks ${spokenSq(f + rank)}`;
      return { text: `can't ${what}`, spoken: said };
    }
  }
  return null;
}

/** castlingProblem in German: whole sentences, { text, spoken }. */
function castlingProblemDe(chess, color, side) {
  const rank = color === 'w' ? '1' : '8';
  const opp = color === 'w' ? 'b' : 'w';
  const name = side === 'k' ? 'kurze' : 'lange';
  const both = (fn) => ({ text: fn((sq) => sq), spoken: fn(spokenSq) });
  if (!chess.getCastlingRights(color)[side]) {
    return both(() => `Die ${name} Rochade ist nicht mehr erlaubt: Der König oder dieser Turm hat schon gezogen`);
  }
  for (const f of side === 'k' ? ['f', 'g'] : ['b', 'c', 'd']) {
    const p = chess.get(f + rank);
    if (p) return both((sq) => `Die ${name} Rochade geht nicht: ${cap(deThe(p.type))} auf ${sq(f + rank)} steht im Weg`);
  }
  const attacker = (sq) => {
    const a = chess.attackers(sq, opp)[0];
    return a ? { sq: a, type: chess.get(a).type } : null;
  };
  const check = attacker('e' + rank);
  if (check) return both((sq) => `Im Schach darf man nicht rochieren: ${cap(deThe(check.type))} auf ${sq(check.sq)} gibt Schach`);
  for (const f of side === 'k' ? ['f', 'g'] : ['d', 'c']) {
    const a = attacker(f + rank);
    if (!a) continue;
    const why = (side === 'k' ? 'f' : 'd') === f ? 'Der König darf beim Rochieren nicht über ein angegriffenes Feld ziehen' : 'Nach der Rochade stünde der König im Schach';
    return both((sq) => `${why}: ${cap(deThe(a.type))} auf ${sq(a.sq)} greift ${sq(f + rank)} an`);
  }
  return null;
}

/**
 * Words for a board that fits no legal move: { text, spoken }.
 *   fen: the game position; seen: from seenChanges against it
 *   putBack: the player is already putting pieces back (after a move out of
 *            turn or an illegal one): just say what's still out of place
 */
export function explainBoard(fen, seen, { putBack = false } = {}) {
  const placement = placementFromFen(fen);
  const typeAt = (sq) => placement[SQUARES.indexOf(sq)]?.toLowerCase();
  const colorOf = (c) => (c === WHITE ? 'w' : 'b');
  const fixesDe = (s) => {
    const both = (fn) => ({ text: fn(s.square), spoken: fn(spokenSq(s.square)) });
    const obj = deTheObj(typeAt(s.square), colorOf(s.was));
    if (s.now === EMPTY) return both((sq) => `stell ${obj} zurück auf ${sq}`);
    if (s.was === EMPTY) return both((sq) => `nimm ${deTheObj(null, colorOf(s.now))} von ${sq} weg`);
    return both((sq) => `stell ${obj} auf ${sq} statt ${colorOf(s.now) === 'w' ? 'der weißen' : 'der schwarzen'} Figur`);
  };
  const pieceOf = (s) => `${s.was === WHITE ? 'white' : 'black'} ${nameAt(placement, s.square)}`;
  const fixes = seen.map((s) =>
    DE
      ? fixesDe(s)
      : s.now === EMPTY
      ? { text: `put the ${pieceOf(s)} back on ${s.square}`, spoken: `put the ${pieceOf(s)} back on ${spokenSq(s.square)}` }
      : s.was === EMPTY
        ? { text: `take the ${colourName(s.now)} piece off ${s.square}`, spoken: `take the ${colourName(s.now)} piece off ${spokenSq(s.square)}` }
        : { text: `${s.square} should have the ${pieceOf(s)}, not a ${colourName(s.now)} piece`, spoken: `${spokenSq(s.square)} should have the ${pieceOf(s)}` },
  );
  const todo = list(fixes.slice(0, 4).map((f) => f.text));
  const said = fixes.length && fixes.length <= 2 ? L(`Please ${list(fixes.map((f) => f.spoken))}.`, `Bitte ${list(fixes.map((f) => f.spoken))}.`) : L('Please check the board against the screen.', 'Bitte vergleiche das Brett mit dem Bildschirm.');
  if (putBack) {
    return { text: todo ? L(`Not back yet: ${todo}.`, `Noch nicht richtig: ${cap(todo)}.`) : L('Not back yet: check the board against the screen.', 'Noch nicht richtig: Vergleiche das Brett mit dem Bildschirm.'), spoken: L(`Not quite. ${said}`, `Noch nicht ganz. ${said}`) };
  }

  const chess = new Chess(fen);
  const turn = chess.turn();
  const left = seen.filter((s) => s.was !== EMPTY);
  const arrived = seen.filter((s) => s.now !== EMPTY);

  // A castling attempt: the king left its home square and arrived two files over.
  for (const color of ['w', 'b']) {
    const occ = color === 'w' ? WHITE : BLACK;
    const rank = color === 'w' ? '1' : '8';
    const king = left.find((s) => s.square === 'e' + rank && s.was === occ && /k/i.test(placement[SQUARES.indexOf(s.square)]));
    if (!king) continue;
    const side = arrived.some((s) => s.square === 'g' + rank && s.now === occ) ? 'k' : arrived.some((s) => s.square === 'c' + rank && s.now === occ) ? 'q' : null;
    if (!side) continue;
    const who = L(color === 'w' ? 'White' : 'Black', deSide(color));
    if (color !== turn) {
      return { text: L(`${who} castled, but it's ${turn === 'w' ? 'White' : 'Black'}'s turn. Put it back.`, `${who} hat rochiert, aber ${deSide(turn)} ist am Zug. Stell König und Turm zurück.`), spoken: L(`It isn't ${who}'s turn. Please put that back.`, `${who} ist nicht am Zug. Bitte stell König und Turm zurück.`) };
    }
    const problem = castlingProblem(chess, color, side);
    if (problem && DE) {
      return { text: `${problem.text}. Stell König und Turm zurück.`, spoken: `${problem.spoken}. Bitte stell König und Turm zurück.` };
    }
    if (problem) {
      return {
        text: `${who} ${problem.text}. Put the king and rook back.`,
        spoken: `${problem.spoken ? cap(problem.spoken) : `${who} ${problem.text}`}. Please put the king and rook back.`,
      };
    }
  }

  // Two or more pieces of one side moved.
  for (const occ of [WHITE, BLACK]) {
    const movers = left.filter((s) => s.was === occ && !arrived.some((a) => a.square === s.square && a.now === occ));
    const dests = arrived.filter((s) => s.now === occ);
    if (movers.length >= 2 && dests.length >= 2) {
      const what = list(movers.map((s) => L(`the ${nameAt(placement, s.square)} on ${s.square}`, `${deName(typeAt(s.square))} auf ${s.square}`)));
      const corner = movers.some((s) => /^[ah][18]$/.test(s.square) && /r/i.test(placement[SQUARES.indexOf(s.square)]));
      const hint = corner ? L(' To castle, move the king two squares toward the rook, then put the rook next to it.', ' Beim Rochieren zieht der König zwei Felder in Richtung Turm, dann kommt der Turm auf die andere Seite direkt neben ihn.') : '';
      return {
        text: L(`Two ${colourName(occ)} pieces moved (${what}) — that isn't one legal move. Put them back.${hint}`, `Zwei ${occ === WHITE ? 'weiße' : 'schwarze'} Figuren wurden bewegt (${what}). Das ist kein erlaubter Zug. Stell sie zurück.${hint}`),
        spoken: L(`I see two ${colourName(occ)} pieces moved. That isn't a legal move. Please put them back.${hint}`, `Zwei ${occ === WHITE ? 'weiße' : 'schwarze'} Figuren wurden bewegt. Das ist kein erlaubter Zug. Bitte stell sie zurück.${hint}`),
      };
    }
  }

  // One piece moved somewhere it can't go.
  if (left.length === 1 && arrived.length === 1 && left[0].was === arrived[0].now) {
    const from = left[0].square;
    const to = arrived[0].square;
    const name = nameAt(placement, from);
    const pseudo = new Chess(fen);
    let why = L(`a ${name} can't move like that`, `So darf ${deThe(typeAt(from))} nicht ziehen`);
    try {
      const color = left[0].was === WHITE ? 'w' : 'b';
      if (color !== turn) why = L(`it isn't ${color === 'w' ? 'White' : 'Black'}'s turn`, `${deSide(color)} ist nicht am Zug`);
      else if (chess.inCheck()) why = L('the king is in check', 'Der König steht im Schach');
      else {
        pseudo.remove(to);
        const p = pseudo.remove(from);
        pseudo.put(p, to);
        const kingSq = SQUARES.find((sq) => pseudo.get(sq)?.type === 'k' && pseudo.get(sq).color === color);
        if (kingSq && pseudo.isAttacked(kingSq, color === 'w' ? 'b' : 'w')) why = L('it would leave the king in check', 'Der König stünde dann im Schach');
      }
    } catch {
      /* keep the plain reason */
    }
    return {
      text: L(`The ${name} on ${from} can't go to ${to}: ${why}. Put it back.`, `${cap(deThe(typeAt(from)))} auf ${from} kann nicht nach ${to}: ${why}. Stell die Figur zurück.`),
      spoken: L(`The ${name} can't go to ${spokenSq(to)}: ${why}. Please put it back.`, `${cap(deThe(typeAt(from)))} kann nicht nach ${spokenSq(to)}. ${why}. Bitte stell die Figur zurück.`),
    };
  }

  // Anything else: say how to make the board match.
  return {
    text: todo
      ? L(`The board doesn't match the game. To match the screen: ${todo}. (If the screen is wrong instead, use Undo move or Enter move.)`, `Das Brett passt nicht zur Partie. So stimmt es wieder: ${cap(todo)}. (Falls der Bildschirm falsch ist, nutze „Zug zurück“ oder „Zug eingeben“.)`)
      : L("The board doesn't match the game. Set it to match the screen, or use Undo.", 'Das Brett passt nicht zur Partie. Stell es so auf wie auf dem Bildschirm oder nutze „Zug zurück“.'),
    spoken: L(`The board doesn't match the game. ${said}`, `Das Brett passt nicht zur Partie. ${said}`),
  };
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);
