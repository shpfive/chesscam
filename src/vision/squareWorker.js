// Runs the square classifier's network (see squareModel.js) in a worker, so
// that when the WebAssembly runtime breaks (out of memory, aborted), the page
// can throw this worker away and start a fresh one with clean memory.
//
// Messages: { id, type: 'load', modelUrl } and
// { id, type: 'run', data: Float32Array, dims }; answers { id, ok, probs? , error? }.

import * as ort from '../../vendor/onnxruntime-web/ort.wasm.min.mjs';

ort.env.wasm.wasmPaths = new URL('../../vendor/onnxruntime-web/', import.meta.url).href;
ort.env.wasm.numThreads = 1;

let session = null;

self.onmessage = async ({ data: msg }) => {
  try {
    if (msg.type === 'load') {
      session = await ort.InferenceSession.create(msg.modelUrl, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      self.postMessage({ id: msg.id, ok: true });
    } else if (msg.type === 'run') {
      if (!session) throw new Error('not loaded');
      const out = await session.run({ crops: new ort.Tensor('float32', msg.data, msg.dims) });
      const probs = new Float32Array(out.probs.data);
      self.postMessage({ id: msg.id, ok: true, probs }, [probs.buffer]);
    }
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: { name: err?.name || 'Error', message: String(err?.message ?? err) } });
  }
};

// The page waits for this before sending anything.
self.postMessage({ ready: true });
