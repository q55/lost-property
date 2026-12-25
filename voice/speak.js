// Edith's own voice, made on the player's computer. It runs beside the game, so the picture never waits for it.
import * as ort from './ort.wasm.min.mjs';
import { phonemize } from './phonemizer.js';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('./', import.meta.url).href;
let ready; const load = () => ready ??= (async () => { const at = f => new URL(f, import.meta.url), [m, b] = await Promise.all([fetch(at('map.json')).then(r => r.json()), fetch(at('edith.onnx')).then(r => { if (!r.ok) throw Error('voice'); return r.arrayBuffer() })]); return { m, s: await ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }) } })();
export async function speak(text, slow = 1.3) {
  const { m, s } = await load(); let p = ''; for (const [, w, stop] of text.matchAll(/([^,.;:!?]*)([,.;:!?]*)/g)) { if (w.trim()) p += (p ? ' ' : '') + (await phonemize(w.trim(), m.lang)).join(' ').trim(); if (stop && p) p += stop[0] }
  const ids = [m.map['^'], m.map._]; for (const c of p.normalize('NFD')) if (c in m.map) ids.push(m.map[c], m.map._); ids.push(m.map.$);
  const o = await s.run({ input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]), scales: new ort.Tensor('float32', Float32Array.from([.667, slow, .8]), [3]) });
  return { rate: m.rate, pcm: Float32Array.from(o[s.outputNames[0]].data), p };
}
if (typeof WorkerGlobalScope !== 'undefined') { let line = Promise.resolve(); onmessage = e => { const { id, text, slow, warm } = e.data; line = line.then(async () => { try { if (warm) { await speak('Hush.'); postMessage({ warm: 1 }); return } const r = await speak(text, slow); postMessage({ id, rate: r.rate, pcm: r.pcm }, [r.pcm.buffer]) } catch (x) { postMessage({ id, warm, error: String(x?.message || x) }) } }) } }
