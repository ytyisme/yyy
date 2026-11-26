import {createEscapeGame, ESCAPE_BUILD_ID, PHASE} from './lib/escape-earth.mjs';
import {createEscapeEarthView} from './lib/escape-earth-view.mjs';
import {loadEscapeTextures} from './lib/escape-earth-assets.mjs';
import {RGBELoader} from './lib/RGBELoader.js';
import {createEscapeInput} from './lib/escape-earth-input.mjs';
import {createEscapeNet} from './lib/escape-earth-net.mjs';
import {bindEscapeUi} from './lib/escape-earth-ui.mjs';

const $=id=>document.getElementById(id);
const canvas=$('view');
const game=createEscapeGame();
let view=null;
let input=null;
let raf=0;
let last=0;
let net=null;
let netInfo={peers:[],online:0,selfId:null};

const ui=bindEscapeUi(document.body,game,{
  onStart(){ beginPlay(); },
  onAccept(){ game.accept(); },
  onRefuse(){ game.refuse(); },
  onBuy(id){ game.buy(id); },
  onRestart(){ restartPlay(); }
});

function stamp(){
  const el=$('build-stamp');
  if(el)el.textContent='版本 '+ESCAPE_BUILD_ID;
}

function size(){
  if(!view||!canvas)return;
  const rect=canvas.parentElement.getBoundingClientRect();
  const w=Math.max(1,Math.floor(rect.width));
  const h=Math.max(1,Math.floor(rect.height));
  canvas.width=w; canvas.height=h;
  canvas.style.width=w+'px'; canvas.style.height=h+'px';
  view.resize(w,h);
}

function pose(){
  const snap=game.snapshot();
  return {phase:snap.phase,x:snap.pose.x,y:snap.pose.y,z:snap.pose.z,yaw:snap.look.yaw};
}

function loop(t){
  const dt=Math.min(0.05,((t-last)||16)/1000);
  last=t;
  const snap=game.tick();
  if(input&&snap.canWalk){
    const axis=input.tick(dt);
    if(axis.x||axis.z)game.move(axis.x,axis.z,dt);
    game.setLook(input.look.yaw,input.look.pitch);
  }
  const now=game.snapshot();
  view?.sync(now,netInfo);
  view?.tick(dt,now);
  ui.apply();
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
}

function bindJoystick(){
  const pad=$('joystick');
  const knob=$('joystick-knob');
  if(!pad||!input)return;
  const end=()=>{
    input.setStick(0,0,false);
    if(knob)knob.style.transform='translate(-50%,-50%)';
  };
  const move=event=>{
    const r=pad.getBoundingClientRect();
    const x=(event.clientX-r.left)/r.width*2-1;
    const y=(event.clientY-r.top)/r.height*2-1;
    const m=Math.hypot(x,y)||1;
    const nx=Math.max(-1,Math.min(1,x/Math.max(1,m)));
    const ny=Math.max(-1,Math.min(1,y/Math.max(1,m)));
    input.setStick(nx,ny,true);
    if(knob)knob.style.transform=`translate(calc(-50% + ${nx*28}px), calc(-50% + ${ny*28}px))`;
  };
  pad.addEventListener('pointerdown',event=>{
    event.preventDefault();
    try{pad.setPointerCapture(event.pointerId);}catch{}
    move(event);
  });
  pad.addEventListener('pointermove',event=>{
    if(event.buttons||event.pressure)move(event);
  });
  pad.addEventListener('pointerup',end);
  pad.addEventListener('pointercancel',end);
}

async function startScene(){
  const THREE=await import('./lib/three.module.js');
  const textures=await loadEscapeTextures(THREE,{RGBELoaderClass:RGBELoader});
  if(view)view.dispose();
  view=createEscapeEarthView(THREE,canvas,textures);
  if(input)input.dispose();
  input=createEscapeInput(canvas,{
    onLook(yaw,pitch){game.setLook(yaw,pitch);}
  });
  bindJoystick();
  view.sync(game.snapshot(),netInfo);
  size();
}

function ensureNet(){
  if(net)return net;
  net=createEscapeNet({
    getPose:pose,
    onPeers(info){netInfo=info||netInfo;},
    onStatus(info){ui.setNet(info);}
  });
  return net;
}

function beginPlay(){
  game.start();
  stamp();
  ensureNet().start();
  if(!raf)raf=requestAnimationFrame(loop);
}

function restartPlay(){
  game.restart();
  stamp();
  if(net){net.stop();net=null;}
  ensureNet().start();
  if(!raf)raf=requestAnimationFrame(loop);
}

canvas.addEventListener('pointerup',event=>{
  const snap=game.snapshot();
  if(snap.phase!==PHASE.moon||!view)return;
  const hit=view.pick(event.clientX,event.clientY);
  if(hit&&hit.type==='shop'){game.buy(hit.id);ui.apply();}
});

window.addEventListener('resize',size);
if(window.visualViewport)window.visualViewport.addEventListener('resize',size);
window.addEventListener('pagehide',()=>{
  if(raf)cancelAnimationFrame(raf);
  raf=0;
  input?.dispose();
  view?.dispose();
  net?.stop();
});

stamp();
startScene().catch(showRenderError);
