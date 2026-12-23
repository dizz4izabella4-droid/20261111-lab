/* 自作部分のみ：無許可の情報取得・抽出・分析・再現・再利用・改変・公開等は許諾しません。例外・正規制作AIの許諾範囲はRIGHTS参照。 Original portions only: unauthorized information acquisition, extraction, analysis, reproduction, reuse, modification or publication is not permitted where authorization is required. Ordinary play, existing permissions, third-party licenses, legal/GitHub rights and authorized production agents are unaffected. RIGHTS: https://github.com/dizz4izabella4-droid/20261111-lab/blob/main/RIGHTS.md */
/* Fantasy travel — progressive input layer for the standalone 3D stages. */
(() => {
  'use strict';
  const mobile = matchMedia('(any-pointer: coarse)').matches &&
    (matchMedia('(hover: none)').matches || navigator.maxTouchPoints > 0);
  document.documentElement.classList.toggle('fantasy-touch',mobile);
  const roots = new WeakMap();
  const clamp = (v, max = 1) => Math.max(-max, Math.min(v, max));
  const dead = 0.19;
  const stick = (x = 0, y = 0) => {
    const len = Math.hypot(x,y);
    if (!Number.isFinite(len) || len <= dead) return [0,0];
    const gain = Math.min(1,(len-dead)/(1-dead))/len;
    return [x*gain,y*gain];
  };
  const css = `
  .ft-control{position:fixed;z-index:35;pointer-events:none;inset:0;color:#fff;font:600 12px/1.2 system-ui,sans-serif}
  .ft-control button,.ft-view,.ft-move{box-sizing:border-box;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  .ft-control button,.ft-move,.ft-view{pointer-events:auto;position:absolute;color:inherit;outline-offset:4px}
  .ft-control button:focus-visible{outline:2px solid #fff}
  .ft-move,.ft-view{width:clamp(70px,22vmin,110px);height:clamp(70px,22vmin,110px);display:grid;place-items:center;border:1px solid #fff9;border-radius:50%;background:#10162788;text-shadow:0 1px 3px #000}
  .ft-move{left:max(13px,env(safe-area-inset-left));bottom:calc(17px + env(safe-area-inset-bottom))}
  .ft-view{right:max(13px,env(safe-area-inset-right));bottom:calc(17px + env(safe-area-inset-bottom))}
  .ft-knob{position:absolute;width:45%;height:45%;border-radius:50%;background:#fffc;box-shadow:0 2px 8px #0006;opacity:0;pointer-events:none}
  .ft-move.ft-engaged .ft-knob{opacity:.8}
  .ft-move.ft-engaged .ft-label{opacity:.3}
  .ft-action{right:max(15px,env(safe-area-inset-right));bottom:calc(clamp(70px,22vmin,110px) + 26px + env(safe-area-inset-bottom));min-width:58px;min-height:44px;border:1px solid #fff9;border-radius:22px;background:#13182ac7;font:inherit}
  .ft-control [hidden]{display:none!important}
  @media(max-height:480px){
    .ft-move,.ft-view{bottom:calc(9px + env(safe-area-inset-bottom))}
    .ft-action{bottom:calc(clamp(70px,22vmin,110px) + 16px + env(safe-area-inset-bottom))}
  }`;
  function install(canvas, options) {
    const s={x:0,z:0,dx:0,dy:0,action:false,reset:false,pad:null,buttons:null,rearm:false,touchIds:new Map(),clear:null,root:null};
    roots.set(canvas,s);
    let move=null, view=null, knob=null;
    function stop() {
      for (const [id,t] of s.touchIds) {
        try { if (t.target.hasPointerCapture(id)) t.target.releasePointerCapture(id); } catch {}
      }
      s.touchIds.clear(); s.rearm=true; s.x=s.z=s.dx=s.dy=0; s.action=s.reset=false;
      move?.classList.remove('ft-engaged');
      // Preserve held controller button history so focus return never fires an action.
    }
    s.clear=stop;
    window.addEventListener('blur',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    window.addEventListener('pagehide',stop);
    window.addEventListener('orientationchange',stop);
    window.addEventListener('gamepaddisconnected',e=>{if(s.pad===e.gamepad.index){s.pad=null;s.buttons=null;}});
    if (!mobile) return s;
    if (!document.getElementById('ft-control-style')) {
      const el=document.createElement('style');
      el.id='ft-control-style';el.textContent=css;document.head.append(el);
    }
    const root=document.createElement('div');
    s.root=root; root.className='ft-control';root.setAttribute('role','group');root.setAttribute('aria-label','スマートフォン操作');
    root.innerHTML='<div class="ft-move" aria-label="移動"><span class="ft-label">移動</span><span class="ft-knob"></span></div><div class="ft-view" aria-label="視点"><span>視点</span></div><button class="ft-action" type="button" hidden>調べる</button>';
    document.body.append(root);
    move=root.querySelector('.ft-move'); view=root.querySelector('.ft-view'); knob=root.querySelector('.ft-knob');
    const button=root.querySelector('button');
    if(options?.actionLabel){button.hidden=false;button.textContent=options.actionLabel;}
    let lastTap=-Infinity;
    button.addEventListener('click',e=>{
      e.stopPropagation();
      const now=performance.now();
      if(now-lastTap<240)return;
      lastTap=now;s.action=true;
    });
    const restrict=c=>{c.style.touchAction='none';c.style.webkitTouchCallout='none';c.style.webkitUserSelect='none';c.addEventListener('contextmenu',e=>{if(e.pointerType!=='mouse')e.preventDefault();});c.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();});};
    [canvas,move,view,button].forEach(restrict);
    function gestures(target,mode) {
      target.addEventListener('pointerdown',e=>{
        if(e.pointerType!=='touch' || [...s.touchIds.values()].some(t=>t.mode===mode))return;
        if(mode==='view' && target===canvas && e.clientX<canvas.getBoundingClientRect().left+canvas.clientWidth*0.42)return;
        e.preventDefault(); e.stopPropagation();
        const t={mode,target,x:e.clientX,y:e.clientY};
        s.touchIds.set(e.pointerId,t);
        try{target.setPointerCapture(e.pointerId);}catch{}
        if(mode==='move')move.classList.add('ft-engaged');
      },{passive:false});
      target.addEventListener('pointermove',e=>{
        const t=s.touchIds.get(e.pointerId);
        if(!t||t.target!==target)return;
        e.preventDefault();e.stopPropagation();
        const x=e.clientX-t.x,y=e.clientY-t.y;
        if(t.mode==='move'){
          const radius=Math.max(24,move.clientWidth*0.37),d=Math.hypot(x,y);
          const scale=d>radius?radius/d:1, xx=x*scale, yy=y*scale;
          s.x=xx/radius;s.z=-yy/radius;
          knob.style.transform=`translate(${xx}px,${yy}px)`;
        }else{
          s.dx+=clamp(x,120);s.dy+=clamp(y,120);
          t.x=e.clientX;t.y=e.clientY;
        }
      },{passive:false});
      const end=e=>{
        const t=s.touchIds.get(e.pointerId);
        if(!t||t.target!==target)return;
        s.touchIds.delete(e.pointerId);
        if(t.mode==='move'){
          s.x=s.z=0;move.classList.remove('ft-engaged');knob.style.transform='';
        }else if(e.type!=='pointerup'){s.dx=s.dy=0;}
        if(e.cancelable)e.preventDefault();e.stopPropagation();
      };
      for(const name of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(name,end,{passive:false});
    }
    let canvasTouch=0;
    canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')canvasTouch=performance.now();},{capture:true});
    canvas.addEventListener('pointerup',e=>{if(e.pointerType==='touch')canvasTouch=performance.now();},{capture:true});
    canvas.addEventListener('click',e=>{
      if(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents===true||(!e.pointerType&&!e.sourceCapabilities&&canvasTouch&&performance.now()-canvasTouch<450)){
        e.preventDefault();e.stopImmediatePropagation();
      }
    },{capture:true});
    gestures(move,'move');gestures(view,'view');gestures(canvas,'view');
    return s;
  }
  function read(canvas, dt, options) {
    if (!canvas) return {x:0,z:0,lookX:0,lookY:0,action:false,reset:false,active:false};
    const s=roots.get(canvas)||install(canvas,options);
    if (document.hidden || !document.hasFocus()) return {x:0,z:0,lookX:0,lookY:0,action:false,reset:false,active:false};
    let gx=0,gz=0,rx=0,ry=0,confirm=false,back=false;
    let pads=[];
    try{pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected&&p.mapping==='standard');}catch{}
    const busy=p=>p.buttons.some(b=>b.pressed)||p.axes.some(a=>Math.abs(a)>.25);
    const p=pads.find(p=>p.index===s.pad)||pads.find(busy)||pads[0];
    if(s.rearm&&!pads.some(busy))s.rearm=false;
    if(p&&!s.rearm) {
      [gx,gz]=stick(p.axes[0],-p.axes[1]);[rx,ry]=stick(p.axes[2],p.axes[3]);
      gx=clamp(gx+Number(!!p.buttons[15]?.pressed)-Number(!!p.buttons[14]?.pressed));
      gz=clamp(gz+Number(!!p.buttons[12]?.pressed)-Number(!!p.buttons[13]?.pressed));
      const current=[!!p.buttons[0]?.pressed,!!p.buttons[8]?.pressed];
      const previous=s.pad===p.index?s.buttons:null;
      confirm=current[0]&&!previous?.[0];back=current[1]&&!previous?.[1]&&!!previous;
      s.pad=p.index;s.buttons=current;
    } else {s.pad=null;s.buttons=null;}
    let x=clamp(s.x+gx),z=clamp(s.z+gz),norm=Math.hypot(x,z);
    if(norm>1){x/=norm;z/=norm;}
    const seconds=Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0));
    const lookX=clamp(s.dx,160)+rx*seconds*720,lookY=clamp(s.dy,160)+ry*seconds*550;
    const action=s.action||confirm,reset=s.reset||back;
    s.dx=s.dy=0;s.action=s.reset=false;
    return {x,z,lookX,lookY,action,reset,active:!!(x||z||lookX||lookY||action||reset)};
  }
  window.FantasyControls=Object.freeze({mobile,read,pixelRatio:(desktopCap=2)=>Math.min(devicePixelRatio||1,mobile?1:desktopCap)});
})();
