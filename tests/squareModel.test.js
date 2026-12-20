// The square classifier's runtime (vision/squareModel.js): what it records
// when it fails, and how it recovers (a fresh runtime after a failed run, the
// page when a worker can't start, another load later).

import { test, assert, eq } from './harness.js';
import { SquareModel, CROP_W, CROP_H } from '../src/vision/squareModel.js';

/** Stand-in runtimes; `plan` says which steps fail. */
function fakes(plan) {
  plan.started = [];
  plan.stopped = 0;
  class Worker {
    kind = 'worker';
    async start() {
      plan.started.push(this.kind);
      if (plan.cannotStart?.includes(this.kind)) throw new Error(`${this.kind} cannot start`);
    }
    async run(data) {
      eq(data.length, 64 * 3 * CROP_W * CROP_H);
      if (plan.failRuns > 0) {
        plan.failRuns--;
        throw Object.assign(new Error('Aborted()'), { name: 'RuntimeError' });
      }
      return new Float32Array(192).fill(1 / 3);
    }
    stop() {
      plan.stopped++;
    }
  }
  class Page extends Worker {
    kind = 'page';
  }
  return { worker: Worker, page: Page };
}

/** A plain board photo (see boardPhoto.js). */
function photo() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 200;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = (i + Math.floor(i / 8)) % 2 ? '#7a5230' : '#e8d3a8';
    ctx.fillRect(20 + (i % 8) * 20, 20 + Math.floor(i / 8) * 20, 20, 20);
  }
  return { canvas, width: 200, height: 200, cornersInPhoto: [[20, 20], [180, 20], [180, 180], [20, 180]], at: 0 };
}

const model = (plan) => new SquareModel({ classes: fakes(plan) });

test('square model: runs in a worker and counts its runs', async () => {
  const plan = {};
  const m = model(plan);
  const probs = await m.classify(photo(), 0);
  eq(probs.length, 192);
  const s = m.status();
  eq(s.runtime, 'worker');
  eq(s.runs, 1);
  eq(s.failures, 0);
  eq(s.lastError, null);
  assert(s.lastRunMs >= 0 && s.lastOkSecondsAgo >= 0, 'run timing recorded');
});

test('square model: a failed run starts a fresh runtime and reads the same board', async () => {
  const plan = { failRuns: 1 };
  const m = model(plan);
  const probs = await m.classify(photo(), 0);
  eq(probs.length, 192, 'the board is still read');
  eq(plan.started, ['worker', 'worker']);
  eq(plan.stopped, 1, 'the broken runtime is let go');
  const s = m.status();
  eq([s.runs, s.failures, s.restarts], [1, 1, 1]);
  eq(s.lastError.stage, 'run (worker)');
  eq(s.lastError.error, 'RuntimeError: Aborted()');
});

test('square model: restarts at most every 15 s, then recovers', async () => {
  const plan = { failRuns: 4 };
  const m = model(plan);
  let threw = 0;
  // Fails, restarts, fails again: this board isn't read.
  await m.classify(photo(), 0).catch(() => threw++);
  // Straight after: no second restart yet.
  await m.classify(photo(), 0).catch(() => threw++);
  eq(threw, 2);
  eq(m.status().restarts, 1);
  // Later, it starts afresh and reads again.
  m.restartedAt -= 16_000;
  const probs = await m.classify(photo(), 0);
  eq(probs.length, 192);
  eq([m.status().restarts, m.status().failures, m.status().runs], [2, 4, 1]);
});

test("square model: runs on the page when a worker can't start", async () => {
  const plan = { cannotStart: ['worker'] };
  const m = model(plan);
  await m.classify(photo(), 0);
  eq(m.status().runtime, 'page');
  eq(m.status().lastError.stage, 'load (worker)');
  // A fresh start tries the page first.
  plan.failRuns = 1;
  await m.classify(photo(), 0);
  eq(plan.started, ['worker', 'page', 'page']);
});

test('square model: a failed load is tried again later', async () => {
  const plan = { cannotStart: ['worker', 'page'] };
  const m = model(plan);
  eq(await m.classify(photo(), 0), null);
  eq(m.ready, false);
  // Not again straight away...
  eq(await m.load(), null);
  eq(plan.started.length, 2);
  // ...but after a while.
  plan.cannotStart = [];
  m.failedAt -= 31_000;
  assert((await m.load()) === m, 'loads now');
  eq((await m.classify(photo(), 0)).length, 192);
});

test("square model: a photo it can't cut up is noted, without a restart", async () => {
  const m = model({});
  await m.load();
  let err = null;
  await m.classify({ ...photo(), cornersInPhoto: null }, 0).catch((e) => (err = e));
  eq(err?.stage, 'crops');
  eq([m.status().failures, m.status().restarts], [1, 0]);
  eq(m.status().lastError.stage, 'crops');
  // The next one is fine.
  eq((await m.classify(photo(), 0)).length, 192);
});

test('square model: the real network reads a board in a worker, and recovers when a run fails', async () => {
  const m = new SquareModel();
  assert(await m.load(), 'loads');
  eq(m.status().runtime, 'worker');
  const probs = await m.classify(photo(), 0);
  eq(probs.length, 192);
  for (let i = 0; i < 64; i++) assert(Math.abs(probs[i * 3] + probs[i * 3 + 1] + probs[i * 3 + 2] - 1) < 1e-3, 'probabilities');
  // Make the next run fail inside the worker (a tensor of the wrong size).
  const broken = m.runtime;
  const run = broken.run.bind(broken);
  broken.run = (data) => run(data.slice(0, 10));
  const again = await m.classify(photo(), 0);
  eq(again.length, 192, 'read by a fresh worker');
  assert(m.runtime !== broken, 'a new runtime');
  eq([m.status().failures, m.status().restarts, m.status().runs], [1, 1, 2]);
  assert(m.status().lastError.error.length > 0, 'the error is kept');
  m.runtime.stop();
});
