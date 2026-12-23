// Look-up shared by the baker (average albedo) and the browser. tex = texture name or null, alb = linear colour multiplier.
// For 'grain' the colour comes from alb and the texture only adds +-15% variation.
import { MAT as M } from './scene-gen.js';
export const TEXN = ['stoneA','stoneB','road','pave','dress','slate','paint','wood','grain'];
export const LOOK = {
  [M.stoneA]:{tex:'stoneA',rough:.85}, [M.stoneB]:{tex:'stoneB',rough:.85}, [M.paint]:{tex:'paint',rough:.42,spec:1}, [M.pave]:{tex:'pave',ground:1}, [M.road]:{tex:'road',ground:1},
  [M.kerb]:{tex:'dress',rough:.4,dark:.5}, [M.slate]:{tex:'slate',rough:.35}, [M.metal]:{tex:'grain',alb:[.035,.037,.042],rough:.38}, [M.zinc]:{tex:'grain',alb:[.30,.32,.33],rough:.42},
  [M.wood]:{tex:'wood',rough:.5}, [M.plaster]:{tex:'grain',alb:[.58,.51,.40],rough:.9}, [M.floor]:{tex:'wood',dark:.75,rough:.45}, [M.ceramic]:{tex:null,alb:[.8,.78,.74],rough:.25},
  [M.leaf]:{tex:null,alb:[.17,.26,.075],rough:.45}, [M.lamp]:{tex:null,alb:[0,0,0],lamp:1}, [M.dress]:{tex:'dress',rough:.8}, [M.sea]:{tex:null,alb:[.05,.075,.08],rough:.3,sea:1},
  [M.trim]:{tex:'grain',alb:[.62,.60,.55],rough:.5}, [M.cloth]:{tex:'grain',alb:[.62,.60,.56],rough:.9}, [M.rug]:{tex:'grain',alb:[.36,.13,.07],rough:.9}, [M.glass]:{glass:1} };
// final light mix. sky and lamps are baked separately so this can be changed without re-baking.
export const MIX = { sky:.55, lamp:[104, 64, 30], lampRadiance:[8.5, 5.6, 2.8], sea:[.115,.145,.155], exposure:2.1 };
