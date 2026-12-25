// Translations: index.html is fully covered, and the German words are right.
// (The German-only checks run with tests/index.html?lang=de&only=German.)

import { test, assert, eq } from './harness.js';
import { DE, deTheObj } from '../src/i18n.js';
import { translatePage } from '../src/i18n-page.js';
import { describeMove, rankVoices } from '../src/speech.js';
import { explainBoard, EMPTY, WHITE, BLACK } from '../src/vision/boardFit.js';
import { Chess } from '../vendor/chessjs/chess.js';

test('every text in index.html has a German translation', async () => {
  const html = await (await fetch('../index.html')).text();
  eq(translatePage(new DOMParser().parseFromString(html, 'text/html')), []);
});

test('pieces as an object in a sentence', () => {
  eq(deTheObj('p', 'w'), 'den weißen Bauern');
  eq(deTheObj('q', 'b'), 'die schwarze Dame');
  eq(deTheObj('n'), 'den Springer');
});

if (DE) {
  const say = (fen, san) => describeMove(new Chess(fen).move(san), { instructions: true });
  test('German: moves in words', () => {
    eq(say(undefined, 'Nf3').spoken, 'Springer von G 1 nach F 3.');
    eq(say('4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1', 'Qxd5').spoken, 'Dame von D 1 schlägt die Dame auf D 5.');
    eq(say('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'exd6').spoken, 'Bauer von E 5 schlägt den Bauern auf D 6, en passant. Nimm den Bauern auf D 5 vom Brett.');
    eq(say('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'a8=Q').spoken, 'Bauer von A 7 nach A 8 und wird zur Dame.');
    eq(say('4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'O-O').spoken, 'Kurze Rochade. König nach G 1, Turm von H 1 nach F 1.');
  });
  test('German: what is wrong on the board', () => {
    const start = new Chess().fen();
    const moved = (a, b, c) => [{ square: a, was: c, now: EMPTY }, { square: b, was: EMPTY, now: c }];
    eq(explainBoard(start, moved('g1', 'g3', WHITE)).text, 'Der Springer auf g1 kann nicht nach g3: So darf der Springer nicht ziehen. Stell die Figur zurück.');
    eq(explainBoard(start, [{ square: 'e2', was: WHITE, now: EMPTY }], { putBack: true }).spoken, 'Noch nicht ganz. Bitte stell den weißen Bauern zurück auf E 2.');
    const blocked = [...moved('e1', 'g1', WHITE).slice(0, 1), { square: 'g1', was: WHITE, now: WHITE }];
    assert(/kurze Rochade geht nicht: Der Läufer auf f1/.test(explainBoard(start, blocked).text), explainBoard(start, blocked).text);
    assert(/schwarze Figur/.test(explainBoard(start, [{ square: 'e4', was: EMPTY, now: BLACK }]).text));
  });
  test('German: a German voice is picked', () => {
    const v = (name, lang) => ({ name, lang, voiceURI: name, localService: true });
    eq(rankVoices([v('Daniel', 'en-GB'), v('Anna', 'de-DE')]).map((x) => x.name), ['Anna']);
  });
}
