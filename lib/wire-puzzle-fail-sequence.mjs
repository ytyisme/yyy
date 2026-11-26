import {LAYOUT} from './wire-puzzle.mjs';

export const FAIL_SCREEN_SRC='./assets/season3/wire-puzzle/fault-screen.png';
export const FAIL_SCREEN_LETTERBOX='#3376d1';

export const FAIL_TIMING=Object.freeze({
  smoke:1200,
  sparks:800,
  black:300,
  flash:100,
  blackout:30000,
  bluescreen:50000,
  whitehold:5000
});

export const FAIL_PHASE_ORDER=Object.freeze([
  'smoke','sparks','black','flash','blackout','bluescreen','whitehold'
]);

export const BLACKOUT_BAR_FLASH_MS=150;
export const BLACKOUT_BAR_CUES=Object.freeze([0,3000,5000]);
export const BLACKOUT_BAR_BLUE='#2f6dff';
export const BLACKOUT_BAR_YELLOW='#ffd400';

export function hairlineCssPx(devicePixelRatio){
  const dpr=Number(devicePixelRatio);
  if(!Number.isFinite(dpr)||dpr<=0)return 1;
  return 1/dpr;
}

export function applyFailBarHairline(target,devicePixelRatio){
  const widthPx=hairlineCssPx(devicePixelRatio);
  if(!target?.style?.setProperty)return {ok:false,widthPx};
  target.style.setProperty('--fail-bar-width',widthPx+'px');
  return {ok:true,widthPx};
}


const IDLE_BARS=Object.freeze({
  showBlueBars:false,
  showYellowBar:false,
  blueCount:2,
  yellowCount:1,
  cue:null,
  flashActive:false
});

export function failEmitterOrigin(layout=LAYOUT){
  const n=layout.nuke;
  return {
    x:n.x,
    y:n.y+n.radius*0.92,
    z:n.z+n.bodyLength*0.42
  };
}

export function failFxForPhase(phase){
  return {
    phase:phase||'idle',
    sceneVisible:phase==='smoke'||phase==='sparks'||phase==='idle'||!phase,
    emitSmoke:phase==='smoke'||phase==='sparks',
    smokeDominant:phase==='smoke',
    emitSparks:phase==='sparks',
    overlay:phase==='black'||phase==='blackout'?'black'
      :phase==='flash'?'white'
      :phase==='bluescreen'?'bluescreen'
      :phase==='whitehold'?'whitehold'
      :'none'
  };
}

export function blackoutBarBoundaries(flashMs=BLACKOUT_BAR_FLASH_MS){
  const edges=[];
  for(const cue of BLACKOUT_BAR_CUES){
    edges.push(cue,cue+flashMs);
  }
  return edges;
}

export function blackoutBarState(phase,phaseElapsed,timing=FAIL_TIMING,flashMs=BLACKOUT_BAR_FLASH_MS){
  if(phase!=='blackout'||!Number.isFinite(phaseElapsed)||phaseElapsed<0||phaseElapsed>=timing.blackout){
    return {...IDLE_BARS};
  }
  const inWindow=(start)=>phaseElapsed>=start&&phaseElapsed<start+flashMs;
  if(inWindow(0)){
    return {showBlueBars:true,showYellowBar:false,blueCount:2,yellowCount:1,cue:0,flashActive:true};
  }
  if(inWindow(3000)){
    return {showBlueBars:true,showYellowBar:true,blueCount:2,yellowCount:1,cue:1,flashActive:true};
  }
  if(inWindow(5000)){
    return {showBlueBars:true,showYellowBar:false,blueCount:2,yellowCount:1,cue:2,flashActive:true};
  }
  return {...IDLE_BARS};
}

export function nextBlackoutBarBoundary(phaseElapsed,timing=FAIL_TIMING,flashMs=BLACKOUT_BAR_FLASH_MS){
  if(!Number.isFinite(phaseElapsed))return null;
  for(const edge of blackoutBarBoundaries(flashMs)){
    if(phaseElapsed<edge&&edge<timing.blackout)return edge;
  }
  return null;
}

export function failSequenceStarts(timing=FAIL_TIMING){
  const starts={};
  let t=0;
  for(const id of FAIL_PHASE_ORDER){
    starts[id]=t;
    t+=timing[id];
  }
  starts.done=t;
  return {starts,total:t};
}

function emptySnapshot(total,extra={}){
  return {
    phase:'idle',
    elapsed:0,
    total,
    phaseStartedAt:0,
    phaseElapsed:0,
    nextAt:0,
    showSmoke:false,
    smokeDominant:false,
    showSparks:false,
    sceneVisible:true,
    layer:'none',
    flashActive:false,
    flashCount:0,
    whiteholdActive:false,
    bars:{...IDLE_BARS},
    inputLocked:false,
    hideHud:false,
    buttons:[],
    recover:false,
    running:false,
    ...extra
  };
}

export function failSequenceAt(elapsedMs,timing=FAIL_TIMING){
  const {starts,total}=failSequenceStarts(timing);
  if(!Number.isFinite(elapsedMs)||elapsedMs<0){
    return emptySnapshot(total);
  }
  let phase='done';
  for(const id of FAIL_PHASE_ORDER){
    if(elapsedMs<starts[id]+timing[id]){
      phase=id;
      break;
    }
  }
  const fx=failFxForPhase(phase==='done'?'idle':phase);
  const flashActive=phase==='flash';
  const phaseStartedAt=starts[phase]??total;
  const phaseElapsed=elapsedMs-phaseStartedAt;
  const phaseEnd=phase==='done'?total:starts[phase]+timing[phase];
  let nextAt=phaseEnd;
  if(phase==='blackout'){
    const barAt=nextBlackoutBarBoundary(phaseElapsed,timing);
    if(barAt!=null)nextAt=phaseStartedAt+barAt;
  }
  return {
    phase,
    elapsed:elapsedMs,
    total,
    phaseStartedAt,
    phaseElapsed,
    nextAt,
    showSmoke:fx.emitSmoke,
    smokeDominant:fx.smokeDominant,
    showSparks:fx.emitSparks,
    sceneVisible:phase==='smoke'||phase==='sparks',
    layer:fx.overlay,
    flashActive,
    flashCount:flashActive?1:0,
    whiteholdActive:phase==='whitehold',
    bars:blackoutBarState(phase,phaseElapsed,timing),
    inputLocked:phase!=='done',
    hideHud:phase!=='done',
    buttons:[],
    recover:phase==='done',
    running:phase!=='done'
  };
}

function barKey(snap){
  const bars=snap.bars||IDLE_BARS;
  return `${snap.phase}:${bars.cue??''}:${bars.showBlueBars?1:0}:${bars.showYellowBar?1:0}`;
}

export function createFailSequence(hooks={}){
  const now=hooks.now||(()=>Date.now());
  const schedule=hooks.schedule||((fn,ms)=>setTimeout(fn,ms));
  const clear=hooks.clear||(id=>clearTimeout(id));
  let started=false;
  let running=false;
  let startTime=0;
  let timer=0;
  let cancelled=false;
  let recovered=false;
  let lastPhase=null;
  let lastBarKey='';
  let lastSnap=failSequenceAt(-1);

  function emit(snap){
    lastSnap=snap;
    hooks.onChange?.(snap);
  }

  function stopTimer(){
    if(timer){
      clear(timer);
      timer=0;
    }
  }

  function finishRecover(){
    if(recovered||cancelled)return;
    recovered=true;
    running=false;
    stopTimer();
    const snap=failSequenceAt(failSequenceStarts().total);
    lastBarKey=barKey(snap);
    emit(snap);
    hooks.onRecover?.(snap);
  }

  function tick(){
    timer=0;
    if(cancelled||!started)return;
    const snap=failSequenceAt(now()-startTime);
    const key=barKey(snap);
    const changed=snap.phase!==lastPhase||key!==lastBarKey||snap.recover;
    lastPhase=snap.phase;
    lastBarKey=key;
    if(changed)emit(snap);
    if(snap.recover){
      finishRecover();
      return;
    }
    timer=schedule(tick,Math.max(0,snap.nextAt-snap.elapsed));
  }

  function start(){
    if(running)return {ok:false,reason:'already-running',state:lastSnap};
    started=true;
    running=true;
    cancelled=false;
    recovered=false;
    lastPhase=null;
    lastBarKey='';
    startTime=now();
    stopTimer();
    tick();
    return {ok:true,once:true,state:lastSnap};
  }

  function sync(){
    if(!running||cancelled)return lastSnap;
    stopTimer();
    tick();
    return lastSnap;
  }

  function cancel(){
    cancelled=true;
    running=false;
    stopTimer();
    lastSnap=failSequenceAt(-1);
    lastPhase=null;
    lastBarKey='';
    return {ok:true,cancelled:true,state:lastSnap};
  }

  function snapshot(){
    if(!started||cancelled)return failSequenceAt(-1);
    if(recovered)return failSequenceAt(failSequenceStarts().total);
    return failSequenceAt(Math.max(0,now()-startTime));
  }

  return {start,sync,cancel,snapshot,get running(){return running;}};
}
