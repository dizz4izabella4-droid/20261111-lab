import { open, grab } from './lib.mjs'; const [ms = 'D', vs = 'near', w = 1280, h = 720] = process.argv.slice(2);
const { b, p, err } = await open('?test', +w, +h); console.log(JSON.stringify(await p.evaluate(() => __t.setup)));
for (const v of vs.split(',')) for (const m of ms) console.log(v, m, JSON.stringify(await grab(p, `shots/${v}_${m}.jpg`, m, v))); if (err.length) console.log(err.slice(0, 6)); await b.close();
