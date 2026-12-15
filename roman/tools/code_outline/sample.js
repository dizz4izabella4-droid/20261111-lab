// 架空のサンプル。動かさない。
import * as THREE from 'three';
import { clamp } from './util.js';

/* 囲みのコメント
function hidden() {}
*/
export const FLOG = { maxDt: 0.1 };
const helper = (a) => a * 2;
let counter = 0;

export function createThing(opts = {}) {
  function inner() { return 1; }   // [CINE G21]
  return { inner };
}

export class Box {
  constructor(w) { this.w = w; }
  get width() { return this.w; }
  static from(o) { return new Box(o.w); }
  async load() {
    if (this.w) { return 1; }
    return 0;
  }
}

async function boot() { createThing(); }   // [STAGE G14] [CINE G21]
