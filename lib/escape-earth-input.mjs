import {clampLookPitch} from "./escape-earth.mjs";

export function createEscapeInput(target,{onLook=()=>{},onMove=()=>{}}={}){
  const keys=new Set();
  const look={yaw:0,pitch:-0.12};
  const stick={x:0,z:0,active:false};
  let dragging=false,lastX=0,lastY=0,disposed=false;

  function key(code,down){
    if(down)keys.add(code);else keys.delete(code);
  }
  function axis(){
    let x=stick.x,z=stick.z;
    if(keys.has("KeyA")||keys.has("ArrowLeft"))x-=1;
    if(keys.has("KeyD")||keys.has("ArrowRight"))x+=1;
    if(keys.has("KeyW")||keys.has("ArrowUp"))z-=1;
    if(keys.has("KeyS")||keys.has("ArrowDown"))z+=1;
    const m=Math.hypot(x,z);
    if(m>1){x/=m;z/=m;}
    return {x,z};
  }
  function onKeyDown(e){if(e.repeat)return;key(e.code,true);}
  function onKeyUp(e){key(e.code,false);}
  function onPointerDown(e){
    if(e.target&&e.target.closest&&e.target.closest("button,a,input,.joystick"))return;
    dragging=true;lastX=e.clientX;lastY=e.clientY;
    try{target.setPointerCapture(e.pointerId);}catch{}
  }
  function onPointerMove(e){
    if(!dragging)return;
    const dx=e.clientX-lastX,dy=e.clientY-lastY;
    lastX=e.clientX;lastY=e.clientY;
    const yaw=look.yaw-dx*0.005;
    look.yaw=Number.isFinite(yaw)?yaw:look.yaw;
    look.pitch=clampLookPitch(look.pitch-dy*0.004);
    onLook(look.yaw,look.pitch);
  }
  function onPointerUp(){dragging=false;}

  window.addEventListener("keydown",onKeyDown);
  window.addEventListener("keyup",onKeyUp);
  target.addEventListener("pointerdown",onPointerDown);
  window.addEventListener("pointermove",onPointerMove);
  window.addEventListener("pointerup",onPointerUp);
  window.addEventListener("pointercancel",onPointerUp);

  function setStick(x,z,active){
    stick.x=x;stick.z=z;stick.active=!!active;
  }

  function tick(dt){
    const a=axis();
    if(a.x||a.z)onMove(a.x,a.z,dt||0.016);
    return a;
  }

  function dispose(){
    if(disposed)return;
    disposed=true;
    window.removeEventListener("keydown",onKeyDown);
    window.removeEventListener("keyup",onKeyUp);
    target.removeEventListener("pointerdown",onPointerDown);
    window.removeEventListener("pointermove",onPointerMove);
    window.removeEventListener("pointerup",onPointerUp);
    window.removeEventListener("pointercancel",onPointerUp);
    keys.clear();
  }

  return {tick,setStick,look,axis,dispose,keys};
}
