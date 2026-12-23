import { open, grab } from './lib.mjs'; import fs from 'fs'; const { b, p } = await open('?test', 960, 540);
for (const z of [9, 11.5, 14.5]) for (const m of 'DEF') { await p.evaluate(z => { __t.look('far'); __t.eye.p.set(0, 1.7, z); }, z); await grab(p, `shots/t${z}_${m}.jpg`, m); } await b.close();
