import {createWashGame, createPressTracker, WASH_RATE, LONG_PRESS_MS, planFaucetClick} from './lib/wash-berries.mjs';
import {createWashView} from './lib/wash-berries-view.mjs';
import {WASH_BUILD_ID, bindFaucetControls, syncFaucetButtons, faucetFeedback} from './lib/wash-berries-faucet-ui.mjs';

const $=id=>document.getElementById(id);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas=$('view');
const game=createWashGame();
const press=createPressTracker();
let view=null;
let raf=0;
let last=0;
let running=false;
let emptyDrag=null;
let pressTimer=0;

function paint(){
  const state=game.snapshot();
  $('clean-count').textContent=String(state.counts.washedInClean);
  $('water-count').textContent=String(Math.round(state.waterLevel*100));
  syncFaucetButtons(document, state.faucetOn);
  const stamp=$('build-stamp');
  if(stamp)stamp.textContent='版本 '+WASH_BUILD_ID;
  if(state.hint)$('status').textContent=state.hint;
  const heldFlag=$('held-flag');
  const scrub=$('scrub-status');
  if(state.held?.type==='brush'){
    heldFlag.hidden=false;
    heldFlag.textContent='刷子已拿起：把刷毛贴着浸湿的草莓来回刷，松开会掉下来。';
  }else if(state.held?.type==='berry'){
    heldFlag.hidden=false;
    const berry=state.berries.find(item=>item.id===state.held.id);
    heldFlag.textContent=berry?.washed?'草莓已洗净：把它放到右边净盆上空再松开。':'这颗还没洗干净，先放回去，用刷子刷。';
  }else{
    heldFlag.hidden=true;
    heldFlag.textContent='';
  }
  const brushing=state.held?.type==='brush'?paint.brushing:null;
  if(brushing){
    scrub.hidden=false;
    const pct=Math.round((brushing.progress||0)*100);
    scrub.innerHTML=brushing.washed
      ?'这颗草莓已经洗净，可以长按放进右边净盆。'
      :`正在刷洗：${pct}%<span id="scrub-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>`;
  }else{
    scrub.hidden=true;
    scrub.textContent='';
  }
  if(state.finished){
    $('result').hidden=false;
    $('result-title').textContent='洗完了';
    $('result-text').textContent='30 颗草莓都已经洗净，并放进了右边的净盆。';
  }
}
paint.brushing=null;

function frame(now){
  raf=requestAnimationFrame(frame);
  if(!view||!running)return;
  const dt=Math.min(0.05,(now-(last||now))/1000);
  last=now;
  game.tickWater(dt);
  const state=game.snapshot();
  const {landed,waterInfo}=view.tick(dt,state);
  paint.brushing=null;
  for(const info of waterInfo){
    if(info.inWater||info.underStream)game.markWet(info.id,{inWater:info.inWater,underStream:info.underStream});
    if(info.contact){
      const result=game.scrubBerry(info.id,WASH_RATE*dt,{contact:true,inWater:info.inWater,underStream:info.underStream});
      const berry=result.state.berries.find(item=>item.id===info.id);
      paint.brushing={id:info.id,progress:berry?.washProgress||0,washed:!!berry?.washed,needsWater:result.reason==='needs-water'};
    }
  }
  for(const item of landed){
    if(!item.target)continue;
    const result=game.placeBerry(item.id,item.target);
    if(!result.ok&&(result.reason==='unwashed-in-clean'||result.reason==='bad-in-clean')){
      game.placeBerry(item.id,'loose');
    }
  }
  paint();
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

function showRenderError(error){
  const message=error&&error.message
    ?('3D 画面无法启动：'+String(error.message)+'。请换用支持 WebGL 的浏览器，并打开硬件加速后点「重试并开始洗草莓」。')
    :'3D 画面无法启动。请换用支持 WebGL 的浏览器，并打开硬件加速后点「重试并开始洗草莓」。';
  const box=$('intro-error');
  if(box){
    box.hidden=false;
    box.textContent=message;
  }
  const start=$('start');
  if(start){
    start.disabled=false;
    start.removeAttribute('aria-disabled');
    start.textContent='重试并开始洗草莓';
  }
  // Keep the intro (and the start button) visible. The full-screen
  // render-error overlay would hide the only way to retry.
  const overlay=$('render-error');
  if(overlay)overlay.hidden=true;
}

function clearRenderError(){
  const box=$('intro-error');
  if(box){
    box.hidden=true;
    box.textContent='';
  }
  const start=$('start');
  if(start){
    start.disabled=false;
    start.textContent='开始洗草莓';
  }
}

function bootView(){
  try{
    if(view)view.dispose();
    view=null;
    view=createWashView(canvas,{reduced});
    view.reset(game.snapshot().berries);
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

function idleFrame(now){
  raf=requestAnimationFrame(idleFrame);
  if(!view||running)return;
  const dt=Math.min(0.05,(now-(idleFrame.last||now))/1000);
  idleFrame.last=now;
  if(game.snapshot().faucetOn)game.tickWater(dt);
  view.tick(dt,game.snapshot());
}

function previewScene(){
  if(!bootView())return;
  if(!running&&!raf)raf=requestAnimationFrame(idleFrame);
}

function startRound({faucetOn=false}={}){
  game.reset();
  press.clear();
  emptyDrag=null;
  clearPressTimer();
  $('result').hidden=true;
  $('render-error').hidden=true;
  if(faucetOn)game.setFaucet(true);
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


function clearPressTimer(){
  if(pressTimer)clearTimeout(pressTimer);
  pressTimer=0;
}

function tryPickHeld(){
  const current=press.current();
  if(!view||!current||current.picked||current.cancelled)return;
  if(!press.canPick(performance.now()))return;
  const target=press.pick();
  if(!target)return;
  const held=target.type==='brush'?game.holdBrush():game.holdBerry(target.id);
  if(held.ok){
    view.startHold(target);
    view.moveHold(current.x,current.y);
    paint();
  }
}


function onPointerDown(event){
  if(!view||!running||!$('intro').hidden)return;
  if(event.button!=null&&event.button!==0)return;
  event.preventDefault();
  canvas.setPointerCapture?.(event.pointerId);
  const hit=view.pick(event.clientX,event.clientY);
  if(hit&&(hit.type==='berry'||hit.type==='brush')){
    press.down(event.pointerId,event.clientX,event.clientY,hit);
    press.markStart(performance.now());
    emptyDrag=null;
    clearPressTimer();
    pressTimer=setTimeout(tryPickHeld,LONG_PRESS_MS+16);
  }else{
    press.clear();
    emptyDrag={id:event.pointerId,x:event.clientX,y:event.clientY};
  }
}

function onPointerMove(event){
  if(!view||!running)return;
  const current=press.current();
  if(current&&current.pointerId===event.pointerId){
    event.preventDefault();
    press.move(event.pointerId,event.clientX,event.clientY);
    tryPickHeld();
    if(press.current()?.picked)view.moveHold(event.clientX,event.clientY);
    return;
  }
  if(emptyDrag&&emptyDrag.id===event.pointerId){
    event.preventDefault();
    const dx=event.clientX-emptyDrag.x;
    if(Math.abs(dx)>2)view.orbitBy(dx);
    emptyDrag.x=event.clientX;
    emptyDrag.y=event.clientY;
  }
}

function finishPointer(event,cancelled){
  clearPressTimer();
  const current=press.current();
  if(current&&current.pointerId===event.pointerId){
    event.preventDefault();
    const result=cancelled?press.cancel(event.pointerId):press.up(event.pointerId);
    if(result.released){
      view.releaseHold();
      const released=game.releaseHeld();
      if(released.held?.type==='brush')paint();
    }
  }
  if(emptyDrag&&emptyDrag.id===event.pointerId)emptyDrag=null;
  try{canvas.releasePointerCapture?.(event.pointerId);}catch{}
}

canvas.addEventListener('pointerdown',onPointerDown);
canvas.addEventListener('pointermove',onPointerMove);
canvas.addEventListener('pointerup',event=>finishPointer(event,false));
canvas.addEventListener('pointercancel',event=>finishPointer(event,true));
canvas.addEventListener('contextmenu',event=>event.preventDefault());
canvas.addEventListener('lostpointercapture',event=>finishPointer(event,true));

function showIntroHint(message){
  const box=$('intro-hint');
  if(!box)return;
  box.hidden=false;
  box.textContent=message;
}

function onFaucetClick(){
  const introOpen=!$('intro').hidden;
  const plan=planFaucetClick({introOpen,faucetOn:game.snapshot().faucetOn});
  if(plan.startRound){
    if(!startRound({faucetOn:true}))return;
  }else{
    game.setFaucet(plan.faucetOn);
  }
  const state=game.snapshot();
  const note=$('faucet-note');
  if(note){
    note.hidden=false;
    note.textContent=faucetFeedback(state.faucetOn);
    note.classList.toggle('is-off', !state.faucetOn);
  }
  paint();
  if(view){
    view.resize();
    view.tick(0,state);
  }
  if($('intro').hidden&&view&&!running)startLoop();
}

bindFaucetControls(document, onFaucetClick);
$('start').addEventListener('click',()=>startRound());
$('again').addEventListener('click',()=>startRound());
$('restart').addEventListener('click',()=>startRound());
window.addEventListener('resize',()=>view?.resize());
window.addEventListener('pagehide',()=>{stopLoop();view?.dispose();view=null;});
window.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopLoop();
  else if($('intro').hidden&&$('render-error').hidden)startLoop();
  else if(!$('intro').hidden&&view&&!raf)raf=requestAnimationFrame(idleFrame);
});

previewScene();
paint();
