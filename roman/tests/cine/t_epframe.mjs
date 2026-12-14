// Node headless unit tests for roman/js/cine/epframe.js
import { EpFrame, EPF } from '../../js/cine/epframe.js';

function makeFakeCine() {
  const calls = { play: [], stop: 0, duck: [], unduck: [] };
  const cine = {
    active: false,
    play(shots, opts) {
      calls.play.push({ shots, opts });
      cine.active = true;
    },
    stop() {
      calls.stop += 1;
      cine.active = false;
    },
    duck(level, fadeSec, radioGain) {
      calls.duck.push({ level, fadeSec, radioGain });
    },
    unduck(fadeSec) {
      calls.unduck.push({ fadeSec });
    },
    calls,
  };
  return cine;
}

function makeFakePlayer() {
  return {
    pos: { x: 100, y: 200, z: -300 },
    quat: { x: 0, y: 0, z: 0, w: 1 },
  };
}

let allPassed = true;
function report(num, label, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`(${num}) ${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ' — ' + detail : ''}`);
}

const STEP = 1 / 60;

// (1) & (2) title('EMBER LINE', cb)
{
  const cine = makeFakeCine();
  const ef = new EpFrame({ cine, audio: { ready: false }, pc: true });
  let calls = 0;
  let callTime = -1;
  let t = 0;
  ef.title('EMBER LINE', () => {
    calls += 1;
    if (callTime < 0) callTime = t;
  });

  const holdRightAfter = ef.holding === true;
  while (t < 5.0) {
    t += STEP;
    ef.update(STEP);
  }

  const expected = 10 * EPF.typeSec + EPF.confirmWait + EPF.lineGrowSec + EPF.titleHold + EPF.titleFade;
  const minT = expected - 0.1;
  const maxT = expected + 0.3;
  const ok1 = holdRightAfter && calls === 1 && callTime >= minT && callTime <= maxT;
  report(1, 'title("EMBER LINE") timing and holding', ok1, `holding0=${holdRightAfter} calls=${calls} t=${callTime.toFixed(3)}s expected=[${minT.toFixed(2)}, ${maxT.toFixed(2)}]`);

  const ok2 = ef.holding === false;
  report(2, 'holding is false after title callback', ok2, `holding=${ef.holding}`);
  ef.dispose();
}

// (3) eyecatch('SPEARPOINT', cb)
{
  const cine = makeFakeCine();
  const ef = new EpFrame({ cine, audio: { ready: false }, pc: true });
  let calls = 0;
  let holdDur = 0;
  let t = 0;
  ef.eyecatch('SPEARPOINT', () => {
    calls += 1;
  });

  while (t < 4.0) {
    if (ef.holding) holdDur += STEP;
    t += STEP;
    ef.update(STEP);
  }

  const ok3 = calls === 1 && Math.abs(holdDur - EPF.eyeSec) <= 0.05 && ef.holding === false;
  report(3, 'eyecatch("SPEARPOINT") holding 2.2s +-0.05 and cb once', ok3, `calls=${calls} holdDur=${holdDur.toFixed(3)}s holdingAfter=${ef.holding}`);
  ef.dispose();
}

// (4) outro('EMBER LINE', { player, onDone })
{
  const cine = makeFakeCine();
  const ef = new EpFrame({ cine, audio: { ready: false }, pc: true });
  const player = makeFakePlayer();
  let calls = 0;
  let doneTime = -1;
  let t = 0;
  ef.outro('EMBER LINE', {
    player,
    onDone: () => {
      calls += 1;
      if (doneTime < 0) doneTime = t;
    },
  });

  let holdAt3 = null;
  let holdAt75 = null;
  let clicked = false;

  while (t < 12.0) {
    t += STEP;
    ef.update(STEP);
    if (holdAt3 === null && t >= 3.0) holdAt3 = ef.holding;
    if (holdAt75 === null && t >= 7.5) holdAt75 = ef.holding;
    if (!clicked && t >= 9.5) {
      clicked = true;
      ef.triggerInput();
    }
  }

  const playOk =
    cine.calls.play.length === 1 &&
    cine.calls.play[0].shots.length === 1 &&
    cine.calls.play[0].shots[0].dur === EPF.outroSec &&
    cine.calls.play[0].shots[0].target === 'player';
  const duckOk = cine.calls.duck.length === 1 && cine.calls.unduck.length === 1;
  const doneOk = calls === 1 && doneTime >= 9.5 && doneTime <= 10.5 && ef.holding === false;
  const ok4 = playOk && duckOk && holdAt3 === false && holdAt75 === true && doneOk;
  report(
    4,
    'outro("EMBER LINE") cine.play, holding transitions, click at 9.5s',
    ok4,
    `playOk=${playOk} duckOk=${duckOk} hold@3=${holdAt3} hold@7.5=${holdAt75} calls=${calls} doneAt=${doneTime.toFixed(3)}s`
  );
  ef.dispose();
}

// (5) cancel() during title
{
  const cine = makeFakeCine();
  const ef = new EpFrame({ cine, audio: { ready: false }, pc: true });
  let calls = 0;
  ef.title('EMBER LINE', () => {
    calls += 1;
  });
  for (let i = 0; i < 20; i++) ef.update(STEP);
  ef.cancel();
  const holdAfterCancel = ef.holding;
  for (let i = 0; i < 300; i++) ef.update(STEP);
  const ok5 = holdAfterCancel === false && calls === 0;
  report(5, 'cancel() during title stops holding and skips cb', ok5, `holding=${holdAfterCancel} calls=${calls}`);
  ef.dispose();
}

// (6) update(0) for 100 frames does not advance any timer
{
  const cine = makeFakeCine();
  const ef = new EpFrame({ cine, audio: { ready: false }, pc: true });
  let calls = 0;
  ef.eyecatch('FIRST FEATHER', () => {
    calls += 1;
  });
  for (let i = 0; i < 100; i++) ef.update(0);
  const holdStillTrue = ef.holding === true && calls === 0;
  // Advance slightly less than full eyeSec to confirm timer started from 0
  let t = 0;
  while (t < EPF.eyeSec - 0.1) {
    t += STEP;
    ef.update(STEP);
  }
  const notYetDone = calls === 0 && ef.holding === true;
  while (t < EPF.eyeSec + 0.2) {
    t += STEP;
    ef.update(STEP);
  }
  const ok6 = holdStillTrue && notYetDone && calls === 1;
  report(6, 'update(0) for 100 frames does not advance timers', ok6, `holdStillTrue=${holdStillTrue} notYetDone=${notYetDone} calls=${calls}`);
  ef.dispose();
}

console.log(`ALL_PASSED=${allPassed}`);
