// 「写真の板」の配置を測定時と同じにするための48pxの型。測定時と同じく、ブラウザの縮小で作る（bake_public.py のあとに実行）
import { chromium } from 'playwright-core'; import fs from 'fs'; const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }), p = await b.newPage();
const u = await p.evaluate(async s => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, 48, 48); return c.toDataURL('image/png'); }, 'data:image/png;base64,' + fs.readFileSync('assets/photo_fixed_a.png').toString('base64'));
fs.writeFileSync('assets/board_mask.png', Buffer.from(u.split(',')[1], 'base64')); await b.close();
