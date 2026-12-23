self.document = { createElement: () => new OffscreenCanvas(300, 150) };
import { buildRoad, buildTown, buffers } from './builder.js';
self.onmessage = (e) => { const { id, what, lite } = e.data; try { const r = (what === 'road' ? buildRoad : buildTown)(lite); self.postMessage({ id, r }, buffers(r)); } catch (x) { self.postMessage({ id, err: String(x && x.stack || x) }); } };
