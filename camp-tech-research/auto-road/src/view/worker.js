// 生成は別スレッドで行い、歩いている画面を止めない
import { World } from '../gen/world.js';
import { makeChunk, makeFar } from '../gen/chunk.js';
let W = null, ver = 0;
onmessage = ({ data: m }) => { if (m.def) { W = new World(m.def, m.plans, m.mode); ver = m.ver; return; } if (m.ver !== ver) return postMessage({ skip: m.key, far: m.far, ver: m.ver }); const c = m.far ? makeFar(W, m.tx, m.tz) : makeChunk(W, m.tx, m.tz); c.ver = ver; c.far = !!m.far; const t = [c.hs.buffer, c.col.buffer]; if (m.far) t.push(c.trees.buffer); else { t.push(c.nr.buffer, c.splat.buffer, c.cells.buffer, c.solids.buffer); for (const k in c.items) t.push(c.items[k].buffer); } postMessage(c, t); };
