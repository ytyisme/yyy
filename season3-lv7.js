import {createWireGame, WIRE_BUILD_ID, wireById, createManualWireDrag} from './lib/wire-puzzle.mjs';
import {createWireView} from './lib/wire-puzzle-view.mjs';
import {bindWireActions, syncWireActions} from './lib/wire-puzzle-ui.mjs';
import {createFailSequence, applyFailBarHairline} from './lib/wire-puzzle-fail-sequence.mjs';

const $=id=>document.getElementById(id);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas=$('view');
const cinemaEl=$('fail-cinema');
function syncFailBarHairline(){
  applyFailBarHairline(cinemaEl,window.devicePixelRatio);
}
syncFailBarHairline();
const game=createWireGame();
let view=null;
let raf=0;
let last=0;
let running=false;
const drag=createManualWireDrag(game,{
  onStart(wireId){view?.moveTip(wireId,drag.lastX,drag.lastY,game.snapshot());},
  onMove(wireId,point,portId){view?.moveTip(wireId,drag.lastX,drag.lastY,game.snapshot());},
  onEnd(wireId){view?.endDrag(wireId);}
});

function applyCinema(snap){
  if(!cinemaEl)return;
  if(!snap||!snap.running){
    cinemaEl.hidden=true;
    cinemaEl.removeAttribute('data-phase');
    cinemaEl.removeAttribute('data-bars-blue');
    cinemaEl.removeAttribute('data-bars-yellow');
    document.body.classList.remove('wire-fail-cinema');
    cinemaEl.setAttribute('aria-hidden','true');
    view?.setFailFx?.('idle');
    return;
  }
  cinemaEl.hidden=false;
  cinemaEl.dataset.phase=snap.phase;
  const bars=snap.bars||{};
  if(snap.phase==='blackout'&&bars.showBlueBars)cinemaEl.dataset.barsBlue='1';
  else cinemaEl.removeAttribute('data-bars-blue');
  if(snap.phase==='blackout'&&bars.showYellowBar)cinemaEl.dataset.barsYellow='1';
  else cinemaEl.removeAttribute('data-bars-yellow');
  cinemaEl.setAttribute('aria-hidden','true');
  document.body.classList.add('wire-fail-cinema');
  view?.setFailFx?.(snap.phase);
  document.body.classList.remove('wire-overlay-open');
  if($('fail'))$('fail').hidden=true;
  if($('result'))$('result').hidden=true;
}

function recoverAfterCinema(){
  applyCinema(null);
  game.reset();
  if($('fail'))$('fail').hidden=true;
  if($('result'))$('result').hidden=true;
  if($('intro'))$('intro').hidden=true;
  if(view){
    view.reset(game.snapshot());
    view.tick(0,game.snapshot());
  }
  paint();
  startLoop();
}

const failCinema=createFailSequence({
  onChange:applyCinema,
  onRecover:recoverAfterCinema
});

function beginFailCinema(){
  if($('fail'))$('fail').hidden=true;
  const started=failCinema.start();
  applyCinema(failCinema.snapshot());
  return started;
}

function cancelFailCinema(){
  failCinema.cancel();
  applyCinema(null);
}

function overlayOpen(){
  if(failCinema.running)return false;
  return Boolean(
    ($('intro')&&!$('intro').hidden)||
    ($('result')&&!$('result').hidden)||
    ($('fail')&&!$('fail').hidden)||
    ($('render-error')&&!$('render-error').hidden)
  );
}

function syncOverlayChrome(){
  if(failCinema.running){
    document.body.classList.add('wire-fail-cinema');
    document.body.classList.remove('wire-overlay-open');
    return;
  }
  document.body.classList.toggle('wire-overlay-open',overlayOpen());
}

function paint(){
  const state=game.snapshot();
  $('connect-count').textContent=String(state.connectedCount);
  const dragging=wireById(state.draggingWire);
  $('select-flag').textContent=dragging?`正在拖：${dragging.label}`:'请按住线头拖到接口';
  if(state.hint)$('status').textContent=state.hint;
  syncWireActions(document,state);
  const stamp=$('build-stamp');
  if(stamp)stamp.textContent='版本 '+WIRE_BUILD_ID;
  if(state.status==='won'&&!failCinema.running){
    $('result').hidden=false;
    $('fail').hidden=true;
  }
  syncOverlayChrome();
}

function applyResult(result){
  paint();
  if(view)view.tick(0,result.state||game.snapshot());
  const state=result.state||game.snapshot();
  if((result.exploded||state.status==='exploded')&&(result.explodeOnce||state.explodeCount===1)){
    beginFailCinema();
  }
}

function showRenderError(error){
  const message=error&&error.message
    ?('3D 画面无法启动：'+String(error.message)+'。请换用支持 WebGL 的浏览器，并打开硬件加速后点「重试并开始接线」。')
    :'3D 画面无法启动。请换用支持 WebGL 的浏览器，并打开硬件加速后点「重试并开始接线」。';
  const box=$('intro-error');
  if(box){box.hidden=false;box.textContent=message;}
  const start=$('start');
  if(start){
    start.disabled=false;
    start.removeAttribute('aria-disabled');
    start.textContent='重试并开始接线';
  }
  const overlay=$('render-error');
  if(overlay)overlay.hidden=true;
}

function clearRenderError(){
  const box=$('intro-error');
  if(box){box.hidden=true;box.textContent='';}
  const start=$('start');
  if(start){start.disabled=false;start.textContent='开始接线';}
}

function bootView(){
  try{
    if(view)view.dispose();
    view=null;
    view=createWireView(canvas,{reduced});
    view.reset(game.snapshot());
    view.resize();
    view.tick(0,game.snapshot());
    clearRenderError();
    return true;
  }catch(error){
    console.error(error);
    view=null;
    showRenderError(error);
    return false;
  }
}

function frame(now){
  raf=requestAnimationFrame(frame);
  if(!view||!running)return;
  const dt=Math.min(0.05,(now-(last||now))/1000);
  last=now;
  view.tick(dt,game.snapshot());
}

function stopLoop(){
  running=false;
  last=0;
  if(raf)cancelAnimationFrame(raf);
  raf=0;
}

function startLoop(){
  if(raf)cancelAnimationFrame(raf);
  running=true;
  last=0;
  raf=requestAnimationFrame(frame);
}

function idleFrame(now){
  raf=requestAnimationFrame(idleFrame);
  if(!view||running)return;
  const dt=Math.min(0.05,(now-(idleFrame.last||now))/1000);
  idleFrame.last=now;
  view.tick(dt,game.snapshot());
}

function previewScene(){
  if(!bootView())return;
  if(!running&&!raf)raf=requestAnimationFrame(idleFrame);
}

function startRound(){
  cancelFailCinema();
  game.reset();
  $('result').hidden=true;
  $('fail').hidden=true;
  $('render-error').hidden=true;
  if(!bootView()){
    $('intro').hidden=false;
    paint();
    return false;
  }
  $('intro').hidden=true;
  paint();
  startLoop();
  requestAnimationFrame(()=>view?.resize());
  return true;
}

function onAction(action){
  if(failCinema.running)return;
  if(action==='restart')startRound();
}

function onPointerDown(event){
  if(failCinema.running){
    event.preventDefault();
    return;
  }
  if(!view||!running||!$('intro').hidden)return;
  if(event.button!=null&&event.button!==0)return;
  event.preventDefault();
  const state=game.snapshot();
  if(state.status!=='playing')return;
  const hit=view.pick(event.clientX,event.clientY);
  if(!hit||hit.type!=='wire'||state.connections[hit.id])return;
  drag.lastX=event.clientX;
  drag.lastY=event.clientY;
  const started=drag.down({pointerId:event.pointerId,hit});
  if(!started.ok)return;
  canvas.setPointerCapture?.(event.pointerId);
  view.moveTip(hit.id,event.clientX,event.clientY,state);
  paint();
}

function onPointerMove(event){
  if(failCinema.running)return;
  if(!view||!running||!drag.current()||drag.current().pointerId!==event.pointerId)return;
  event.preventDefault();
  drag.lastX=event.clientX;
  drag.lastY=event.clientY;
  const portHit=view.pickPort(event.clientX,event.clientY,game.snapshot());
  const point=view.pointOnPlane(event.clientX,event.clientY);
  drag.move({pointerId:event.pointerId,point,portHit});
  paint();
}

function finishPointer(event,cancelled){
  const session=drag.current();
  if(!session||session.pointerId!==event.pointerId){
    try{canvas.releasePointerCapture?.(event.pointerId);}catch{}
    return;
  }
  event.preventDefault?.();
  let result;
  if(cancelled||failCinema.running){
    result=drag.cancel({pointerId:event.pointerId});
  }else{
    const portHit=view?view.pickPort(event.clientX,event.clientY,game.snapshot()):null;
    result=drag.up({pointerId:event.pointerId,portHit});
  }
  if(!failCinema.running)applyResult(result);
  try{canvas.releasePointerCapture?.(event.pointerId);}catch{}
}

canvas.addEventListener('pointerdown',onPointerDown);
canvas.addEventListener('pointermove',onPointerMove);
canvas.addEventListener('pointerup',event=>finishPointer(event,false));
canvas.addEventListener('pointercancel',event=>finishPointer(event,true));
canvas.addEventListener('lostpointercapture',event=>finishPointer(event,true));
canvas.addEventListener('contextmenu',event=>event.preventDefault());

bindWireActions(document,onAction);
$('start').addEventListener('click',()=>startRound());
$('again').addEventListener('click',()=>startRound());
$('retry').addEventListener('click',()=>startRound());
window.addEventListener('resize',()=>{syncFailBarHairline();view?.resize();});
window.addEventListener('pagehide',()=>{
  cancelFailCinema();
  stopLoop();
  view?.dispose();
  view=null;
});
window.addEventListener('visibilitychange',()=>{
  if(failCinema.running)failCinema.sync();
  if(document.hidden){
    if(!failCinema.running)stopLoop();
    return;
  }
  if($('intro').hidden&&$('render-error').hidden)startLoop();
  else if(!$('intro').hidden&&view&&!raf)raf=requestAnimationFrame(idleFrame);
});

previewScene();
paint();
