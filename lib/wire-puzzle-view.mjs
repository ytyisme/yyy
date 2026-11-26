import * as THREE from './three.module.js';
import {LAYOUT, WIRES, PORTS, PORT_ORDER, pickFromPoint} from './wire-puzzle.mjs';
import {failEmitterOrigin} from './wire-puzzle-fail-sequence.mjs';
import {applyWireCamera, pointerOnDragPlane, rayFromPointer, pickPortByRay, dragThroughPoint} from './wire-puzzle-camera.mjs';

const WIRE_COLOR={red:0xe23d2d,yellow:0xf0c400,green:0x2e9a4a};
const PORT_COLOR={black:0x1e1e24,purple:0x6b3fa0,blue:0x2a6dd1};

function std(color,opts={}){
  return new THREE.MeshStandardMaterial({
    color,
    roughness:opts.roughness??0.55,
    metalness:opts.metalness??0.05,
    emissive:opts.emissive??0x000000,
    emissiveIntensity:opts.emissiveIntensity??0,
    transparent:!!opts.transparent,
    opacity:opts.opacity??1,
    depthWrite:opts.depthWrite??true
  });
}

function labelTexture(text,fg,bg){
  const canvas=document.createElement('canvas');
  canvas.width=256;
  canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=bg;
  ctx.beginPath();
  const r=28;
  ctx.moveTo(r,0);ctx.lineTo(256-r,0);ctx.quadraticCurveTo(256,0,256,r);
  ctx.lineTo(256,160-r);ctx.quadraticCurveTo(256,160,256-r,160);
  ctx.lineTo(r,160);ctx.quadraticCurveTo(0,160,0,160-r);
  ctx.lineTo(0,r);ctx.quadraticCurveTo(0,0,r,0);ctx.closePath();
  ctx.fill();
  ctx.lineWidth=10;
  ctx.strokeStyle=fg;
  ctx.stroke();
  ctx.fillStyle=fg;
  ctx.font='bold 108px "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(text,128,88);
  const tex=new THREE.CanvasTexture(canvas);
  tex.needsUpdate=true;
  return tex;
}

function makeLabel(text,fg,bg){
  const map=labelTexture(text,fg,bg);
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(0.38,0.24),mat);
  mesh.renderOrder=6;
  mesh.userData.map=map;
  return mesh;
}

function radiationTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=256;
  canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,256,256);
  ctx.translate(128,128);
  ctx.fillStyle='#f0d000';
  ctx.beginPath();
  ctx.arc(0,0,122,0,Math.PI*2);
  ctx.fill();
  ctx.lineWidth=12;
  ctx.strokeStyle='#171717';
  ctx.stroke();
  ctx.fillStyle='#171717';
  for(let i=0;i<3;i++){
    ctx.beginPath();
    const a=-Math.PI/2+i*(2*Math.PI/3);
    ctx.moveTo(Math.cos(a+0.42)*18,Math.sin(a+0.42)*18);
    ctx.arc(0,0,96,a-0.42,a+0.42);
    ctx.lineTo(Math.cos(a-0.42)*18,Math.sin(a-0.42)*18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0,0,22,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#f0d000';
  ctx.beginPath();
  ctx.arc(0,0,10,0,Math.PI*2);
  ctx.fill();
  const tex=new THREE.CanvasTexture(canvas);
  tex.needsUpdate=true;
  tex.colorSpace=THREE.SRGBColorSpace||tex.colorSpace;
  return tex;
}

function makeNuke(){
  const n=LAYOUT.nuke;
  const group=new THREE.Group();
  const olive=std(0x6e7a4a,{roughness:0.52,metalness:0.18});
  const dark=std(0x3f4636,{roughness:0.48,metalness:0.22});
  const metal=std(0x7a8076,{roughness:0.35,metalness:0.4});
  const yellow=std(0xe6c200,{roughness:0.42,metalness:0.1});
  const body=new THREE.Mesh(new THREE.CylinderGeometry(n.radius,n.radius,n.bodyLength,28,1),olive);
  body.rotation.x=Math.PI/2;
  body.castShadow=true;
  body.receiveShadow=true;
  body.userData.role='nuke-body';
  const nose=new THREE.Mesh(new THREE.ConeGeometry(n.radius*0.98,n.noseLength,24),olive);
  nose.rotation.x=Math.PI/2;
  nose.position.z=n.bodyLength/2+n.noseLength/2;
  nose.castShadow=true;
  const tip=new THREE.Mesh(new THREE.SphereGeometry(n.radius*0.22,16,12),dark);
  tip.position.z=n.bodyLength/2+n.noseLength*0.92;
  const shoulder=new THREE.Mesh(new THREE.SphereGeometry(n.radius,24,16,0,Math.PI*2,0,Math.PI/2),olive);
  shoulder.rotation.x=Math.PI/2;
  shoulder.position.z=n.bodyLength/2;
  const tail=new THREE.Mesh(new THREE.SphereGeometry(n.radius,24,16,0,Math.PI*2,0,Math.PI/2),dark);
  tail.rotation.x=-Math.PI/2;
  tail.position.z=-n.bodyLength/2;
  tail.castShadow=true;
  const frontBand=new THREE.Mesh(new THREE.CylinderGeometry(n.radius+0.01,n.radius+0.01,0.07,28),yellow);
  frontBand.rotation.x=Math.PI/2;
  frontBand.position.z=n.bodyLength*0.22;
  const rearBand=new THREE.Mesh(new THREE.CylinderGeometry(n.radius+0.01,n.radius+0.01,0.07,28),yellow);
  rearBand.rotation.x=Math.PI/2;
  rearBand.position.z=-n.bodyLength*0.18;
  group.add(body,shoulder,nose,tip,tail,frontBand,rearBand);
  for(let i=0;i<4;i++){
    const pivot=new THREE.Group();
    pivot.rotation.z=Math.PI/4+i*Math.PI/2;
    const fin=new THREE.Mesh(new THREE.BoxGeometry(0.045,n.finSpan+0.08,n.finLength),dark);
    fin.position.set(0,n.radius+n.finSpan*0.42,-n.bodyLength/2-n.finLength*0.28);
    fin.castShadow=true;
    pivot.add(fin);
    group.add(pivot);
  }
  const decal=new THREE.Mesh(
    new THREE.CircleGeometry(0.17,32),
    new THREE.MeshBasicMaterial({map:radiationTexture(),transparent:true,depthWrite:false})
  );
  decal.position.set(0,n.radius*0.22,n.bodyLength/2*0.62);
  decal.lookAt(0,n.radius*1.6,n.bodyLength/2+1.4);
  decal.renderOrder=5;
  decal.userData.role='nuke-warning';
  group.add(decal);
  for(const def of WIRES){
    const start=LAYOUT.wires[def.id].start;
    const sock=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.055,0.11,10),metal);
    sock.rotation.z=Math.PI/2;
    sock.position.set(start.x-n.x,start.y-n.y,start.z-n.z);
    group.add(sock);
  }
  const panel=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.82,0.34),dark);
  panel.position.set(0.58-n.x,0.32-n.y,0.08-n.z);
  panel.castShadow=true;
  group.add(panel);
  group.position.set(n.x,n.y,n.z);
  group.userData.kind='nuke';
  return group;
}

function makeBench(){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(4.8,0.12,2.4),std(0xc4a078,{roughness:0.7}));
  mesh.position.y=-0.42;
  mesh.receiveShadow=true;
  return mesh;
}

function curveFor(start,end){
  const sx=start.x,sy=start.y,sz=start.z;
  const ex=end.x,ey=end.y,ez=end.z;
  const span=Math.hypot(ex-sx,ey-sy,ez-sz);
  const sag=Math.min(0.22,0.06+span*0.08);
  const pull=new THREE.Vector3(
    sx+(ex-sx)*0.45,
    sy+(ey-sy)*0.45-sag,
    sz+(ez-sz)*0.45
  );
  const near=new THREE.Vector3(sx+(ex-sx)*0.18,sy+(ey-sy)*0.12,sz+(ez-sz)*0.18);
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(sx,sy,sz),
    near,
    pull,
    new THREE.Vector3(ex,ey,ez)
  ]);
}

export function createWireView(canvas,{reduced=false}={}){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!reduced,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,reduced?1.25:2));
  renderer.shadowMap.enabled=!reduced;
  renderer.setClearColor(0xeef3f4,1);
  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0xeef3f4,9,18);
  const camera=new THREE.PerspectiveCamera(42,1,0.1,50);
  scene.add(new THREE.HemisphereLight(0xf7fbff,0x6a6258,0.95));
  const key=new THREE.DirectionalLight(0xfff6ea,1.1);
  key.position.set(-2.2,4.2,3.4);
  key.castShadow=true;
  scene.add(key,new THREE.AmbientLight(0xffffff,0.28));
  scene.add(makeBench(),makeNuke());

  const wires=new Map();
  for(const def of WIRES){
    const color=WIRE_COLOR[def.color];
    const group=new THREE.Group();
    const start=LAYOUT.wires[def.id].start;
    const tipPos=LAYOUT.wires[def.id].tip;
    const tube=new THREE.Mesh(new THREE.TubeGeometry(curveFor(start,tipPos),18,0.035,8,false),std(color,{roughness:0.45}));
    tube.castShadow=true;
    const tip=new THREE.Mesh(new THREE.SphereGeometry(0.095,14,12),std(color,{metalness:0.25,roughness:0.3,emissive:color,emissiveIntensity:0.12}));
    tip.position.set(tipPos.x,tipPos.y,tipPos.z);
    tip.userData.kind='wire';
    tip.userData.id=def.id;
    tip.castShadow=true;
    const hit=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
    hit.position.copy(tip.position);
    hit.userData.kind='wire';
    hit.userData.id=def.id;
    hit.userData.role='hit';
    const fg=def.label==='黑'?'#111111':'#ffffff';
    const bg=def.label==='黑'?'#ffe96a':def.label==='紫'?'#6b3fa0':'#2a6dd1';
    const label=makeLabel(def.label,fg,bg);
    label.position.set(tipPos.x,tipPos.y+0.22,tipPos.z+0.02);
    group.add(tube,tip,hit,label);
    group.userData={def,tube,tip,hit,label,freeTip:{...tipPos}};
    scene.add(group);
    wires.set(def.id,group);
  }

  const ports=new Map();
  for(const id of PORT_ORDER){
    const def=PORTS.find(item=>item.id===id);
    const spot=LAYOUT.ports[id];
    const group=new THREE.Group();
    const well=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.12,0.1,16),std(PORT_COLOR[def.color],{metalness:0.35,roughness:0.35}));
    well.rotation.z=Math.PI/2;
    well.userData.kind='port';
    well.userData.id=id;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.13,0.02,8,18),std(0xf4f1ea,{metalness:0.2}));
    ring.rotation.y=Math.PI/2;
    const fg=def.label==='黑'?'#f7f7f7':'#ffffff';
    const bg=def.label==='黑'?'#1e1e24':def.label==='紫'?'#6b3fa0':'#2a6dd1';
    const label=makeLabel(def.label,fg,bg);
    label.position.set(0,0.22,0.02);
    group.add(well,ring,label);
    group.position.set(spot.x,spot.y,spot.z);
    group.userData={def,well,label};
    scene.add(group);
    ports.set(id,group);
  }

  const SPARKS=56;
  const SMOKES=28;
  const fxRoot=new THREE.Group();
  const origin=failEmitterOrigin(LAYOUT);
  fxRoot.position.set(origin.x,origin.y,origin.z);
  fxRoot.userData.role='fail-emitter';
  scene.add(fxRoot);
  const sparkGeo=new THREE.SphereGeometry(0.035,6,6);
  const sparks=Array.from({length:SPARKS},()=>{
    const mesh=new THREE.Mesh(sparkGeo,new THREE.MeshBasicMaterial({color:0xffc14a,transparent:true,opacity:0,depthWrite:false}));
    mesh.visible=false;
    mesh.renderOrder=8;
    fxRoot.add(mesh);
    return mesh;
  });
  const smokeGeo=new THREE.SphereGeometry(0.14,8,8);
  const smokes=Array.from({length:SMOKES},()=>{
    const mesh=new THREE.Mesh(smokeGeo,new THREE.MeshStandardMaterial({color:0x6f6a66,transparent:true,opacity:0,roughness:1,depthWrite:false}));
    mesh.visible=false;
    mesh.renderOrder=9;
    fxRoot.add(mesh);
    return mesh;
  });
  let boomLife=0;
  let lastExplode=0;
  let failPhase='idle';
  let sparksArmed=false;

  function updateWire(id,end,selected=false){
    const group=wires.get(id);
    const start=LAYOUT.wires[id].start;
    group.userData.tube.geometry.dispose();
    group.userData.tube.geometry=new THREE.TubeGeometry(curveFor(start,end),18,0.035,8,false);
    group.userData.tip.position.set(end.x,end.y,end.z);
    if(group.userData.hit)group.userData.hit.position.set(end.x,end.y,end.z);
    group.userData.label.position.set(end.x,end.y+0.22,end.z+0.02);
    group.userData.tip.material.emissiveIntensity=selected?0.7:0.12;
    group.userData.tip.scale.setScalar(selected?1.18:1);
  }

  function spawnSmoke(){
    smokes.forEach(mesh=>{
      mesh.visible=true;
      mesh.position.set((Math.random()-0.5)*0.18,0.02+Math.random()*0.08,(Math.random()-0.5)*0.16);
      mesh.userData.v={x:(Math.random()-0.5)*0.25,y:0.55+Math.random()*0.55,z:(Math.random()-0.5)*0.25};
      mesh.userData.life=1.05+Math.random()*0.45;
      mesh.scale.set(0.7,0.7,0.7);
      mesh.material.opacity=0.7;
    });
  }

  function spawnSparks(){
    sparks.forEach(mesh=>{
      mesh.visible=true;
      mesh.position.set((Math.random()-0.5)*0.16,0.04+Math.random()*0.1,(Math.random()-0.5)*0.14);
      mesh.userData.v={x:(Math.random()-0.5)*2.6,y:1.6+Math.random()*3.2,z:(Math.random()-0.5)*2.6};
      mesh.userData.life=0.35+Math.random()*0.4;
      mesh.material.opacity=1;
    });
    sparksArmed=true;
  }

  function startBoom(){
    const next=failEmitterOrigin(LAYOUT);
    fxRoot.position.set(next.x,next.y,next.z);
    boomLife=2.0;
    sparksArmed=false;
    sparks.forEach(mesh=>{mesh.visible=false;});
    spawnSmoke();
  }

  function setFailFx(phase){
    const next=phase||'idle';
    if(next===failPhase)return failPhase;
    const pos=failEmitterOrigin(LAYOUT);
    fxRoot.position.set(pos.x,pos.y,pos.z);
    if(next==='smoke'){
      startBoom();
    }else if(next==='sparks'){
      if(failPhase!=='smoke')startBoom();
      if(!sparksArmed)spawnSparks();
      boomLife=Math.max(boomLife,0.9);
    }else if(next==='idle'){
      clearBoom();
    }
    failPhase=next;
    return failPhase;
  }

  function stepBoom(dt){
    if(boomLife<=0)return;
    boomLife=Math.max(0,boomLife-dt);
    sparks.forEach(mesh=>{
      if(!mesh.visible)return;
      mesh.userData.life-=dt;
      mesh.userData.v.y-=3.6*dt;
      mesh.position.x+=mesh.userData.v.x*dt;
      mesh.position.y+=mesh.userData.v.y*dt;
      mesh.position.z+=mesh.userData.v.z*dt;
      mesh.material.opacity=Math.max(0,mesh.userData.life*2);
      if(mesh.userData.life<=0)mesh.visible=false;
    });
    smokes.forEach(mesh=>{
      if(!mesh.visible)return;
      mesh.userData.life-=dt;
      mesh.position.x+=mesh.userData.v.x*dt;
      mesh.position.y+=mesh.userData.v.y*dt;
      mesh.position.z+=mesh.userData.v.z*dt;
      const grow=0.7+(1.3-mesh.userData.life)*1.15;
      mesh.scale.set(grow,grow*1.15,grow);
      mesh.material.opacity=Math.max(0,mesh.userData.life*0.5);
      if(mesh.userData.life<=0)mesh.visible=false;
    });
  }

  function clearBoom(){
    boomLife=0;
    lastExplode=0;
    sparksArmed=false;
    failPhase='idle';
    sparks.forEach(mesh=>{mesh.visible=false;});
    smokes.forEach(mesh=>{mesh.visible=false;});
  }

  function sync(state){
    for(const def of WIRES){
      const portId=state.connections[def.id];
      if(portId){
        const port=LAYOUT.ports[portId];
        updateWire(def.id,{x:port.x-0.08,y:port.y,z:port.z},false);
      }else if(!wires.get(def.id).userData.dragging){
        updateWire(def.id,wires.get(def.id).userData.freeTip,state.selectedWire===def.id);
      }else{
        wires.get(def.id).userData.tip.material.emissiveIntensity=0.55;
      }
    }
    if(state.explodeCount>lastExplode){
      lastExplode=state.explodeCount;
      if(failPhase==='idle')startBoom();
    }
  }

  function resize(){
    const rect=canvas.getBoundingClientRect();
    const w=Math.max(1,rect.width);
    const h=Math.max(1,rect.height);
    renderer.setSize(w,h,false);
    applyWireCamera(camera,w/h);
  }

  function reset(state){
    clearBoom();
    setHoverPort(null);
    for(const def of WIRES){
      const group=wires.get(def.id);
      group.userData.dragging=false;
      updateWire(def.id,group.userData.freeTip,false);
    }
    sync(state||{connections:{},selectedWire:null,explodeCount:0});
    resize();
    renderer.render(scene,camera);
  }

  function tick(dt,state){
    if(state)sync(state);
    stepBoom(dt);
    for(const group of wires.values()){
      group.userData.label.quaternion.copy(camera.quaternion);
    }
    for(const group of ports.values()){
      group.userData.label.quaternion.copy(camera.quaternion);
    }
    renderer.render(scene,camera);
    return {booming:boomLife>0};
  }

  let hoverPort=null;
  function setHoverPort(id){
    hoverPort=id||null;
    for(const [portId,group] of ports){
      const on=hoverPort===portId;
      group.scale.setScalar(on?1.16:1);
      if(group.userData.well&&group.userData.well.material){
        group.userData.well.material.emissive=new THREE.Color(on?0xf4e7b0:0x000000);
        group.userData.well.material.emissiveIntensity=on?0.35:0;
      }
    }
  }

  function pick(clientX,clientY,{prefer='any'}={}){
    const rect=canvas.getBoundingClientRect();
    const pointer=new THREE.Vector2(
      ((clientX-rect.left)/Math.max(1,rect.width))*2-1,
      -((clientY-rect.top)/Math.max(1,rect.height))*2+1
    );
    const raycaster=new THREE.Raycaster();
    raycaster.setFromCamera(pointer,camera);
    if(prefer==='port'){
      const ray=rayFromPointer(camera,clientX,clientY,rect);
      const hit=pickPortByRay(ray.origin,ray.direction,{connections:{}});
      return hit?{type:'port',id:hit.id}:null;
    }
    const objects=[];
    for(const group of wires.values()){
      objects.push(group.userData.tip);
      if(group.userData.hit)objects.push(group.userData.hit);
    }
    for(const group of ports.values())objects.push(group.userData.well);
    const hits=raycaster.intersectObjects(objects,false);
    if(!hits.length)return null;
    const obj=hits[0].object;
    return {type:obj.userData.kind,id:obj.userData.id};
  }

  function pickPort(clientX,clientY,state){
    const rect=canvas.getBoundingClientRect();
    const ray=rayFromPointer(camera,clientX,clientY,rect);
    const hit=pickPortByRay(ray.origin,ray.direction,state||{connections:{}});
    return hit?{type:'port',id:hit.id}:null;
  }

  function pointOnPlane(clientX,clientY){
    const rect=canvas.getBoundingClientRect();
    return pointerOnDragPlane(camera,clientX,clientY,rect,dragThroughPoint());
  }

  function moveTip(wireId,clientX,clientY,state){
    const point=pointOnPlane(clientX,clientY);
    if(!point)return null;
    const group=wires.get(wireId);
    if(!group)return null;
    group.userData.dragging=true;
    updateWire(wireId,point,true);
    const hovered=pickPort(clientX,clientY,state);
    setHoverPort(hovered?hovered.id:null);
    return point;
  }

  function endDrag(wireId){
    const group=wires.get(wireId);
    if(group)group.userData.dragging=false;
    setHoverPort(null);
  }

  function dispose(){
    clearBoom();
    renderer.dispose();
    scene.traverse(obj=>{
      if(obj.geometry)obj.geometry.dispose();
      if(obj.material){
        const list=Array.isArray(obj.material)?obj.material:[obj.material];
        list.forEach(m=>{
          if(m.map)m.map.dispose();
          m.dispose();
        });
      }
    });
  }

  resize();
  return {resize,reset,tick,pick,pickPort,pointOnPlane,moveTip,endDrag,setHoverPort,setFailFx,failFxRoot:fxRoot,dispose,camera,scene};
}
