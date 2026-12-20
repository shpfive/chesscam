// The square classifier: a small neural network (MobileNetV3-small, trained on
// real games with tools/train/) that looks at each square of a board photo
// and says how likely it is to be empty, hold a white piece or hold a black
// piece. That's enough to tell which legal move was played (see boardFit.js),
// including captures, which look the same as the reverse capture to the
// change detector.
//
// Each square's crop is the square plus the column of picture above it, where
// a piece standing on it shows. The geometry must match crop_box() in
// tools/train/data.py exactly.
//
// Runs with ONNX Runtime Web (WebAssembly, one thread) once per still board:
// a few hundred milliseconds on a phone. It runs in a worker (squareWorker.js)
// where it can: if the runtime breaks, a fresh worker starts with clean
// memory. Browsers that can't run it there run it on the page.

import { applyHomography, boardToImage, squareToGrid, uprightAt } from './geometry.js';

export const CROP_W = 72;
export const CROP_H = 128;
const ORT_DIR = new URL('../../vendor/onnxruntime-web/', import.meta.url).href;
const ORT_MODULE = new URL('../../vendor/onnxruntime-web/ort.wasm.min.mjs', import.meta.url).href;
const MODEL_URL = new URL('../../models/squares.onnx', import.meta.url).href;
const WORKER_URL = new URL('./squareWorker.js', import.meta.url).href;
const DIMS = [64, 3, CROP_H, CROP_W];

const LOAD_TIMEOUT_MS = 60_000;
const RUN_TIMEOUT_MS = 10_000; // a few hundred ms is usual; a hung runtime gets replaced
const RESTART_GAP_MS = 15_000; // at most one fresh start this often
const RELOAD_GAP_MS = 30_000; // after a failed load, try again this often

/** [x0, y0, x1, y1] of square i's crop (a1 = 0) in the photo. */
export function cropBox(H, i, rotation) {
  const [gx, gy] = squareToGrid(i % 8, Math.floor(i / 8), rotation);
  const { base, sideways, up } = uprightAt(H, gx + 0.5, gy + 0.5);
  const ys = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) => applyHomography(H, gx + a, gy + b)[1]);
  const top = Math.max(...ys);
  const half = 0.75 * sideways;
  return [base[0] - half, base[1] - 2.2 * up, base[0] + half, top + 0.15 * (top - Math.min(...ys))];
}

/**
 * The 64 crops as one float tensor (64 x 3 x 128 x 72, RGB 0..1), a1 first.
 * Parts of a crop outside the photo are black, as in training.
 */
export function cropTensor(photo, rotation, sheet = document.createElement('canvas')) {
  const H = boardToImage(photo.cornersInPhoto);
  if (sheet.width !== CROP_W * 8) sheet.width = CROP_W * 8;
  if (sheet.height !== CROP_H * 8) sheet.height = CROP_H * 8;
  const ctx = sheet.getContext('2d', { willReadFrequently: true });
  // (Safari gives no context once the page's canvases use too much memory.)
  if (!ctx) throw new Error('no canvas to cut the squares on (out of canvas memory?)');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  const W = photo.width;
  const Hh = photo.height;
  for (let i = 0; i < 64; i++) {
    const [x0, y0, x1, y1] = cropBox(H, i, rotation);
    const dx = (i % 8) * CROP_W;
    const dy = Math.floor(i / 8) * CROP_H;
    // Clip the source to the photo by hand (Safari draws nothing for a
    // source rectangle that sticks out of the image).
    const sx0 = Math.max(0, x0);
    const sy0 = Math.max(0, y0);
    const sx1 = Math.min(W, x1);
    const sy1 = Math.min(Hh, y1);
    if (sx1 <= sx0 || sy1 <= sy0) continue;
    const kx = CROP_W / (x1 - x0);
    const ky = CROP_H / (y1 - y0);
    ctx.drawImage(photo.canvas, sx0, sy0, sx1 - sx0, sy1 - sy0, dx + (sx0 - x0) * kx, dy + (sy0 - y0) * ky, (sx1 - sx0) * kx, (sy1 - sy0) * ky);
  }
  const px = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
  const plane = CROP_W * CROP_H;
  const out = new Float32Array(64 * 3 * plane);
  for (let i = 0; i < 64; i++) {
    const ox = (i % 8) * CROP_W;
    const oy = Math.floor(i / 8) * CROP_H;
    const base = i * 3 * plane;
    for (let y = 0; y < CROP_H; y++) {
      let p = ((oy + y) * sheet.width + ox) * 4;
      const row = y * CROP_W;
      for (let x = 0; x < CROP_W; x++, p += 4) {
        out[base + row + x] = px[p] / 255;
        out[base + plane + row + x] = px[p + 1] / 255;
        out[base + 2 * plane + row + x] = px[p + 2] / 255;
      }
    }
  }
  return out;
}

/** "Name: message" of an error, kept short for the shared cases. */
const describe = (err) => `${err?.name || 'Error'}: ${String(err?.message ?? err)}`.slice(0, 300);
/** An error saying which step failed ('crops' or 'run'). */
const failure = (stage, err) => Object.assign(new Error(describe(err)), { stage, cause: err });

/** The network in a worker, which can be thrown away and started afresh. */
class WorkerRuntime {
  kind = 'worker';
  calls = new Map();
  next = 1;

  async start(modelUrl) {
    this.worker = new Worker(WORKER_URL, { type: 'module' });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('worker did not start')), LOAD_TIMEOUT_MS);
      this.worker.onerror = (e) => {
        clearTimeout(timer);
        e.preventDefault?.();
        reject(new Error(e.message || 'worker failed to start'));
      };
      this.worker.onmessage = ({ data }) => {
        if (!data?.ready) return;
        clearTimeout(timer);
        resolve();
      };
    });
    this.worker.onmessage = ({ data }) => {
      const call = this.calls.get(data.id);
      if (!call) return;
      this.calls.delete(data.id);
      if (data.ok) call.resolve(data);
      else call.reject(Object.assign(new Error(data.error?.message), { name: data.error?.name || 'Error' }));
    };
    this.worker.onerror = (e) => {
      e.preventDefault?.();
      this.failAll(new Error(e.message || 'worker error'));
    };
    await this.call({ type: 'load', modelUrl }, LOAD_TIMEOUT_MS);
  }

  call(msg, timeoutMs, transfer = []) {
    return new Promise((resolve, reject) => {
      const id = this.next++;
      const timer = setTimeout(() => {
        this.calls.delete(id);
        reject(Object.assign(new Error(`no answer in ${timeoutMs / 1000} s`), { name: 'TimeoutError' }));
      }, timeoutMs);
      const done = (fn) => (v) => {
        clearTimeout(timer);
        fn(v);
      };
      this.calls.set(id, { resolve: done(resolve), reject: done(reject) });
      this.worker.postMessage({ ...msg, id }, transfer);
    });
  }

  async run(data) {
    const { probs } = await this.call({ type: 'run', data, dims: DIMS }, RUN_TIMEOUT_MS, [data.buffer]);
    return probs;
  }

  failAll(err) {
    for (const call of this.calls.values()) call.reject(err);
    this.calls.clear();
  }

  stop() {
    this.worker?.terminate();
    this.failAll(new Error('stopped'));
  }
}

/** The network on the page, for browsers that can't run it in a worker. */
class PageRuntime {
  kind = 'page';

  async start(modelUrl) {
    const ort = await import(ORT_MODULE);
    ort.env.wasm.wasmPaths = ORT_DIR;
    ort.env.wasm.numThreads = 1;
    this.ort = ort;
    this.session = await ort.InferenceSession.create(modelUrl, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  }

  async run(data) {
    const out = await this.session.run({ crops: new this.ort.Tensor('float32', data, DIMS) });
    return new Float32Array(out.probs.data);
  }

  stop() {
    try {
      Promise.resolve(this.session?.release?.()).catch(() => {});
    } catch {
      // (Already broken: nothing to free.)
    }
    this.session = null;
  }
}

const RUNTIMES = { worker: WorkerRuntime, page: PageRuntime };

/**
 * The classifier. When it fails it says why (status(), kept with shared
 * cases) and recovers: a failed run starts a fresh runtime and tries once
 * more; a failed load is tried again later.
 */
export class SquareModel {
  /** runtimes: the kinds to try, in order (tests pass their own classes). */
  constructor({ url = MODEL_URL, runtimes = ['worker', 'page'], classes = RUNTIMES } = {}) {
    this.url = url;
    this.kinds = runtimes;
    this.classes = classes;
    this.runtime = null;
    this.loading = null;
    this.failedAt = 0;
    this.restartedAt = -Infinity;
    this.busy = Promise.resolve();
    this.sheet = null;
    this.counts = { runs: 0, failures: 0, restarts: 0 };
    this.lastError = null;
    this.lastOkAt = 0;
    this.lastRunMs = null;
  }

  get ready() {
    return !!this.runtime;
  }

  /** Start the runtime (once). Resolves to this, or null if it can't run here (it's tried again later). */
  load() {
    if (this.loading && !(this.failedAt && Date.now() - this.failedAt >= RELOAD_GAP_MS)) return this.loading;
    this.failedAt = 0;
    this.loading = (async () => {
      for (const kind of this.kinds) {
        const rt = new this.classes[kind]();
        try {
          await rt.start(this.url);
          this.runtime = rt;
          // Start the same kind next time.
          this.kinds = [kind, ...this.kinds.filter((k) => k !== kind)];
          return this;
        } catch (err) {
          rt.stop();
          this.noteFailure(`load (${kind})`, err);
        }
      }
      console.warn('Square classifier unavailable; using change detection only', this.lastError?.text);
      this.failedAt = Date.now();
      return null;
    })();
    return this.loading;
  }

  /** Throw the runtime away and start a fresh one (not too often). Resolves true if it's running. */
  async restart() {
    if (Date.now() - this.restartedAt < RESTART_GAP_MS) return false;
    this.restartedAt = Date.now();
    this.counts.restarts++;
    this.runtime?.stop();
    this.runtime = null;
    this.loading = null;
    return !!(await this.load());
  }

  noteFailure(stage, err) {
    this.counts.failures++;
    this.lastError = { stage, text: describe(err), at: Date.now() };
    console.warn(`Square classifier failed (${stage})`, err);
  }

  /** How it's been doing, for the shared cases. */
  status() {
    const ago = (t) => (t ? Math.round((Date.now() - t) / 100) / 10 : null);
    const e = this.lastError;
    return {
      runtime: this.runtime?.kind || null,
      ...this.counts,
      lastRunMs: this.lastRunMs,
      lastOkSecondsAgo: ago(this.lastOkAt),
      lastError: e ? { stage: e.stage, error: e.text, secondsAgo: ago(e.at) } : null,
    };
  }

  /**
   * Probabilities for each square of a board photo (see boardPhoto.js):
   * Float32Array(192), [empty, white, black] for a1, b1, ... h8.
   */
  async classify(photo, rotation) {
    if (!(await this.load())) return null;
    const run = this.busy.then(() => this.classifyNow(photo, rotation));
    this.busy = run.catch(() => {});
    return run;
  }

  async classifyNow(photo, rotation) {
    try {
      return await this.runOnce(photo, rotation);
    } catch (err) {
      // The runtime may be broken for good (WebAssembly aborted, out of
      // memory): start a fresh one and try this board again.
      if (err.stage !== 'run' || !(await this.restart())) throw err;
      return this.runOnce(photo, rotation);
    }
  }

  async runOnce(photo, rotation) {
    let data;
    try {
      // One canvas for the crops, kept: Safari frees canvases slowly.
      this.sheet ||= document.createElement('canvas');
      data = cropTensor(photo, rotation, this.sheet);
    } catch (err) {
      this.noteFailure('crops', err);
      // Let it go; the next board gets a new one.
      this.sheet.width = this.sheet.height = 0;
      this.sheet = null;
      throw failure('crops', err);
    }
    const runtime = this.runtime;
    if (!runtime) throw failure('run', new Error('not loaded'));
    const t0 = performance.now();
    try {
      const probs = await runtime.run(data);
      this.counts.runs++;
      this.lastRunMs = Math.round(performance.now() - t0);
      this.lastOkAt = Date.now();
      return probs;
    } catch (err) {
      this.noteFailure(`run (${runtime.kind})`, err);
      throw failure('run', err);
    }
  }
}
