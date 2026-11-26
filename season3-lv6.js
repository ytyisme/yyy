import {createCookGame, COOK_BUILD_ID, PHASE} from './lib/cook-soup.mjs';
import {createCookView} from './lib/cook-soup-view.mjs';
import {bindDockActions, syncDockActions, progressCopy} from './lib/cook-soup-ui.mjs';

const $=id=>document.getElementById(id);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas=$('view');
const game=createCookGame();
let view=null;
let raf=0;
let last=0;
let running=false;
let stirring=false;
let transitionTimer=0;
let dragging=null;

function paint(){
  const state=game.snapshot();
  const progress=progressCopy(state);
  $('progress-label').textContent=progress.label;
  $('progress-value').textContent=progress.value;
  $('salt-count').textContent=String(state.saltInPot);
  $('stir-count').textContent=String(state.stirLaps);
  if(state.hint)$('status').textContent=state.hint;
  const held=$('held-flag');
  if(state.held==='shovel'){
    held.hidden=false;
    held.textContent=state.shovelLoaded?'铲子里已经有菜了：把它倒进锅里。':'铲子已拿起：先铲起旁边的菜，再倒进锅里。';
  }else if(state.held==='salt-spoon'){
    held.hidden=false;
    held.textContent=state.saltLoaded?'勺里有盐：对准锅倒下去，还没倒进锅的不算。':'盐勺已拿起：对准盐盒舀盐，点空处不算。';
  }else{
    held.hidden=true;
    held.textContent='';
  }
  const note=$('action-note');
  if(state.transitioning){
    note.hidden=false;
    note.textContent='正在转到下一步…';
  }else if(state.readyToStir&&state.phase===PHASE.POT_FINISH){
    note.hidden=false;
    note.textContent=`绕锅心搅拌：${state.stirLaps}/5 圈`;
  }else{
    note.hidden=true;
  }
  syncDockActions(document,state);
  const stamp=$('build-stamp');
  if(stamp)stamp.textContent='版本 '+COOK_BUILD_ID;
  if(state.finished){
    $('result').hidden=false;
    $('result-title').textContent='汤做好了';
    $('result-text').textContent='你已经把大葱、胡萝卜和盐做成汤，搅拌后品尝过了。这一关没有额外奖励。';
  }
}

function scheduleTransition(state){
  if(!state.transitioning)return;
  if(transitionTimer)return;
  transitionTimer=window.setTimeout(()=>{
    transitionTimer=0;
    const result=game.finishTransition();
    paint();
    if(view){
      view.reset(result.state);
      view.resize();
    }
  },reduced?200:700);
}

function applyResult(result){
  paint();
  if(view)view.tick(0,result.state||game.snapshot());
  scheduleTransition(result.state||game.snapshot());
}

function showRenderError(error){
  const message=error&&error.message
    ?('3D 画面无法启动：'+String(error.message)+'。请换用支持 WebGL 的浏览器，并打开硬件加速后点「重试并开始做汤」。')
    :'3D 画面无法启动。请换用支持 WebGL 的浏览器，并打开硬件加速后点「重试并开始做汤」。';
  const box=$('intro-error');
  if(box){box.hidden=false;box.textContent=message;}
  const start=$('start');
  if(start){
    start.disabled=false;
    start.removeAttribute('aria-disabled');
    start.textContent='重试并开始做汤';
  }
  const overlay=$('render-error');
  if(overlay)overlay.hidden=true;
}

function clearRenderError(){
  const box=$('intro-error');
  if(box){box.hidden=true;box.textContent='';}
  const start=$('start');
  if(start){start.disabled=false;start.textContent='开始做汤';}
}

function bootView(){
  try{
    if(view)view.dispose();
    view=null;
    view=createCookView(canvas,{reduced});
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
  if(transitionTimer){clearTimeout(transitionTimer);transitionTimer=0;}
  game.reset();
  stirring=false;
  dragging=null;
  $('result').hidden=true;
  $('render-error').hidden=true;
  if(!bootView()){
    $('intro').hidden=false;
    paint();
    return false;
  }
  $('intro').hidden=true;
  const hint=$('intro-hint');
  if(hint){hint.hidden=true;hint.textContent='';}
  paint();
  startLoop();
  requestAnimationFrame(()=>view?.resize());
  return true;
}

function onAction(action,payload={}){
  if(action==='restart'){
    startRound();
    return;
  }
  const result=game.interact(action,payload);
  applyResult(result);
}

function onPointerDown(event){
  if(!view||!running||!$('intro').hidden)return;
  if(event.button!=null&&event.button!==0)return;
  event.preventDefault();
  canvas.setPointerCapture?.(event.pointerId);
  const state=game.snapshot();
  if(state.phase===PHASE.POT_FINISH&&state.readyToStir&&!state.transitioning){
    const point=view.pointOnHold(event.clientX,event.clientY);
    if(point){
      stirring=true;
      dragging={id:event.pointerId,kind:'stir'};
      applyResult(game.stirSample(point.x,point.z));
      return;
    }
  }
  if(state.held==='shovel'||state.held==='salt-spoon'){
    dragging={id:event.pointerId,kind:state.held};
    view.moveHeld(state.held,event.clientX,event.clientY);
    return;
  }
  const target=view.pick(event.clientX,event.clientY);
  if(target)applyResult(game.handlePick(target));
}

function onPointerMove(event){
  if(!view||!running||!dragging||dragging.id!==event.pointerId)return;
  event.preventDefault();
  const point=view.pointOnHold(event.clientX,event.clientY);
  if(dragging.kind==='stir'&&point){
    applyResult(game.stirSample(point.x,point.z));
    return;
  }
  if(point)view.moveHeld(dragging.kind,event.clientX,event.clientY);
}

function onPointerUp(event){
  if(!dragging||dragging.id!==event.pointerId){
    try{canvas.releasePointerCapture?.(event.pointerId);}catch{}
    return;
  }
  event.preventDefault();
  if(dragging.kind==='stir'){
    game.stirEnd();
    paint();
  }else{
    const target=view?.pick(event.clientX,event.clientY);
    if(target)applyResult(game.handlePick(target));
  }
  stirring=false;
  dragging=null;
  try{canvas.releasePointerCapture?.(event.pointerId);}catch{}
}

canvas.addEventListener('pointerdown',onPointerDown);
canvas.addEventListener('pointermove',onPointerMove);
canvas.addEventListener('pointerup',onPointerUp);
canvas.addEventListener('pointercancel',onPointerUp);
canvas.addEventListener('lostpointercapture',onPointerUp);
canvas.addEventListener('contextmenu',event=>event.preventDefault());

bindDockActions(document,onAction);
$('start').addEventListener('click',()=>startRound());
$('again').addEventListener('click',()=>startRound());
window.addEventListener('resize',()=>view?.resize());
window.addEventListener('pagehide',()=>{stopLoop();view?.dispose();view=null;});
window.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopLoop();
  else if($('intro').hidden&&$('render-error').hidden)startLoop();
  else if(!$('intro').hidden&&view&&!raf)raf=requestAnimationFrame(idleFrame);
});

previewScene();
paint();
