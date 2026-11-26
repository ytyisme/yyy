import {createNoodleGame, createNoodlePointer, NOODLE_BUILD_ID} from './lib/noodle-stand.mjs';
import {createNoodleStandView} from './lib/noodle-stand-view.mjs';
import {bindNoodleUi} from './lib/noodle-stand-ui.mjs';

const $=id=>document.getElementById(id);
const canvas=$('view');
const game=createNoodleGame();
const pointer=createNoodlePointer(game);
let view=null;
let raf=0;
let last=0;
const ui=bindNoodleUi(document.body,game,{
  onHint(snap){
    const stamp=$('build-stamp');
    if(stamp)stamp.textContent='版本 '+NOODLE_BUILD_ID;
    if(view)view.sync(snap||game.snapshot());
  }
});

function size(){
  if(!view||!canvas)return;
  const rect=canvas.parentElement.getBoundingClientRect();
  const w=Math.max(1,Math.floor(rect.width));
  const h=Math.max(1,Math.floor(rect.height));
  canvas.width=w; canvas.height=h;
  canvas.style.width=w+'px'; canvas.style.height=h+'px';
  view.resize(w,h);
  view.tick(0,()=>{});
}

function loop(t){
  const dt=Math.min(0.05,((t-last)||16)/1000);
  last=t;
  if(view)view.tick(dt,()=>{game.finishCut();ui.apply();},d=>{const before=game.snapshot();const out=game.tickPour(d);if(out&&out.state&&(out.state.lastAction==='finish-pour'||(before.nozzleCup&&before.nozzleCup.filling)))ui.apply();});
  raf=requestAnimationFrame(loop);
}

function showRenderError(error){
  const box=$('intro-error');
  if(box){
    box.hidden=false;
    box.textContent=error&&error.message
      ?('3D 画面无法启动：'+String(error.message)+'。请换用支持 WebGL 的浏览器，并打开硬件加速后再试。')
      :'3D 画面无法启动。请换用支持 WebGL 的浏览器，并打开硬件加速后再试。';
  }
  const start=$('start');
  if(start){start.disabled=false;start.textContent='重试并开始做面';}
}

async function startScene(){
  const THREE=await import('./lib/three.module.js');
  if(view)view.dispose();
  view=createNoodleStandView(THREE,canvas);
  view.sync(game.snapshot());
  size();
  if(!raf)raf=requestAnimationFrame(loop);
}

function applyHit(result){
  view?.sync(game.snapshot());
  ui.apply();
  return result;
}

let pressX=0,pressY=0;
canvas.addEventListener('pointerdown',event=>{
  if($('intro')&&!$('intro').hidden)return;
  if($('result')&&!$('result').hidden)return;
  event.preventDefault();
  try{canvas.setPointerCapture(event.pointerId);}catch{}
  pressX=event.clientX;pressY=event.clientY;
  const hit=view?view.pick(event.clientX,event.clientY):null;
  applyHit(pointer.down(hit));
});
canvas.addEventListener('pointermove',event=>{
  const cur=pointer.current();
  if(cur&&!cur.moved){
    const dx=event.clientX-pressX,dy=event.clientY-pressY;
    if(dx*dx+dy*dy<64)return;
    pointer.move();
  }
  if(view&&pointer.current()&&pointer.current().type==='cup'&&pointer.current().moved){
    const pt=view.projectToTable(event.clientX,event.clientY);
    if(pt)view.setHeldPoint(pt);
  }
});
canvas.addEventListener('pointerup',event=>{
  const hit=view?view.pick(event.clientX,event.clientY):null;
  applyHit(pointer.up(hit));
});
canvas.addEventListener('pointercancel',()=>{pointer.cancel();});

window.addEventListener('resize',size);
if(window.visualViewport)window.visualViewport.addEventListener('resize',size);

const _apply=ui.apply;
ui.apply=function(){
  const snap=_apply();
  view?.sync(snap);
  return snap;
};

startScene().catch(showRenderError);
