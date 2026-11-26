import * as THREE from './three.module.js';
import {LAYOUT, HOLD_PLANE_Y, PHASE} from './cook-soup.mjs';
import {applyCookCamera, pointerOnPlane} from './cook-soup-camera.mjs';

function mat(color,opts={}){
  return new THREE.MeshStandardMaterial({color,roughness:opts.roughness??0.7,metalness:opts.metalness??0,emissive:opts.emissive??0x000000,emissiveIntensity:opts.emissiveIntensity??0,transparent:!!opts.transparent,opacity:opts.opacity??1});
}

function makeTable(){
  const group=new THREE.Group();
  const top=new THREE.Mesh(new THREE.BoxGeometry(4.6,0.12,2.6),mat(0xc4a075,{roughness:0.62}));
  top.position.y=-0.06;
  top.receiveShadow=true;
  group.add(top);
  const floor=new THREE.Mesh(new THREE.BoxGeometry(8,0.08,6),mat(0xe8d9c4,{roughness:0.9}));
  floor.position.y=-0.16;
  floor.receiveShadow=true;
  group.add(floor);
  return group;
}

function makeBoard(){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(LAYOUT.table.board.width,LAYOUT.table.board.height,LAYOUT.table.board.depth),mat(0xead7b0,{roughness:0.55}));
  mesh.position.set(LAYOUT.table.board.x,LAYOUT.table.board.height/2,LAYOUT.table.board.z);
  mesh.receiveShadow=true;
  mesh.userData.kind='board';
  return mesh;
}

function makeScallion(){
  const group=new THREE.Group();
  const parts=[];
  for(let i=0;i<5;i++){
    const piece=new THREE.Group();
    const white=new THREE.Mesh(new THREE.CylinderGeometry(0.05-i*0.002,0.055-i*0.002,0.16,12),mat(0xf4f1e6));
    white.rotation.z=Math.PI/2;
    const green=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.05,0.2,10),mat(0x3f9a4a));
    green.rotation.z=Math.PI/2;
    green.position.x=0.17;
    piece.add(white,green);
    piece.position.x=-0.36+i*0.18;
    piece.castShadow=true;
    group.add(piece);
    parts.push(piece);
  }
  group.userData.kind='vegetable';
  group.userData.parts=parts;
  group.position.set(LAYOUT.table.vegetable.x,LAYOUT.table.vegetable.y,LAYOUT.table.vegetable.z);
  return group;
}

function makeCarrot(){
  const group=new THREE.Group();
  const body=new THREE.Mesh(new THREE.ConeGeometry(0.11,0.85,14),mat(0xef7a2a,{roughness:0.5}));
  body.rotation.z=Math.PI/2;
  body.castShadow=true;
  const tops=new THREE.Mesh(new THREE.ConeGeometry(0.08,0.22,7),mat(0x2f7a32));
  tops.position.x=0.5;
  tops.castShadow=true;
  group.add(body,tops);
  const parts=[];
  for(let i=0;i<5;i++){
    const slice=new THREE.Mesh(new THREE.CylinderGeometry(0.09-i*0.008,0.1-i*0.008,0.14,12),mat(0xef7a2a));
    slice.rotation.z=Math.PI/2;
    slice.position.x=-0.32+i*0.16;
    slice.visible=false;
    slice.castShadow=true;
    group.add(slice);
    parts.push(slice);
  }
  group.userData.kind='vegetable';
  group.userData.body=body;
  group.userData.tops=tops;
  group.userData.parts=parts;
  group.position.set(LAYOUT.table.vegetable.x,LAYOUT.table.vegetable.y,LAYOUT.table.vegetable.z);
  return group;
}

function makeKnife(){
  const group=new THREE.Group();
  const blade=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.03,0.1),mat(0xdfe6ee,{metalness:0.7,roughness:0.25}));
  blade.position.x=0.16;
  const handle=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.05,0.07),mat(0x5b3a28));
  handle.position.x=-0.16;
  group.add(blade,handle);
  group.position.set(LAYOUT.table.knife.x,LAYOUT.table.knife.y,LAYOUT.table.knife.z);
  group.userData.kind='knife';
  group.castShadow=true;
  return group;
}

function makePot(){
  const group=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CylinderGeometry(LAYOUT.pot.pot.radius,LAYOUT.pot.pot.radius*0.92,LAYOUT.pot.pot.height,28,1,true),mat(0x8a93a0,{metalness:0.55,roughness:0.35}));
  body.position.y=LAYOUT.pot.pot.height/2;
  body.receiveShadow=true;
  const bottom=new THREE.Mesh(new THREE.CircleGeometry(LAYOUT.pot.pot.radius*0.92,28),mat(0x6f7782,{metalness:0.5,roughness:0.4}));
  bottom.rotation.x=-Math.PI/2;
  const rim=new THREE.Mesh(new THREE.TorusGeometry(LAYOUT.pot.pot.radius,0.04,10,36),mat(0xa8b0ba,{metalness:0.6,roughness:0.3}));
  rim.rotation.x=Math.PI/2;
  rim.position.y=LAYOUT.pot.pot.height;
  const soup=new THREE.Mesh(new THREE.CylinderGeometry(LAYOUT.pot.pot.radius*0.9,LAYOUT.pot.pot.radius*0.9,0.07,28),mat(0xf6f1df,{roughness:0.35,transparent:true,opacity:0.92}));
  soup.position.y=LAYOUT.pot.pot.height*0.72;
  soup.userData.part='soup';
  const swirl=new THREE.Mesh(new THREE.TorusGeometry(LAYOUT.pot.pot.radius*0.45,0.03,8,24),mat(0xefe6c8,{transparent:true,opacity:0.55}));
  swirl.rotation.x=Math.PI/2;
  swirl.position.y=soup.position.y+0.04;
  swirl.userData.part='swirl';
  group.add(body,bottom,rim,soup,swirl);
  group.position.set(LAYOUT.pot.pot.x,LAYOUT.pot.pot.y,LAYOUT.pot.pot.z);
  group.userData.kind='pot';
  group.userData.soup=soup;
  group.userData.swirl=swirl;
  return group;
}

function makeBits(kind,count=8){
  const group=new THREE.Group();
  const color=kind==='scallion'?0x3f9a4a:0xef7a2a;
  for(let i=0;i<count;i++){
    const mesh=new THREE.Mesh(
      kind==='scallion'?new THREE.TorusGeometry(0.05,0.016,6,10):new THREE.BoxGeometry(0.08,0.05,0.08),
      mat(color,{roughness:0.55})
    );
    mesh.position.set((Math.random()-0.5)*0.7,0,(Math.random()-0.5)*0.7);
    mesh.rotation.set(Math.random(),Math.random(),Math.random());
    mesh.castShadow=true;
    mesh.userData.orbit=0.18+Math.random()*0.32;
    mesh.userData.angle=Math.random()*Math.PI*2;
    mesh.userData.speed=0.6+Math.random()*0.6;
    group.add(mesh);
  }
  group.visible=false;
  return group;
}

function makePile(kind){
  const group=new THREE.Group();
  const color=kind==='scallion'?0x3f9a4a:0xef7a2a;
  for(let i=0;i<6;i++){
    const mesh=new THREE.Mesh(
      kind==='scallion'?new THREE.CylinderGeometry(0.045,0.05,0.12,8):new THREE.CylinderGeometry(0.07,0.08,0.08,8),
      mat(color)
    );
    mesh.rotation.z=Math.PI/2;
    mesh.position.set((i%3-1)*0.1,0.04,Math.floor(i/3)*0.1-0.05);
    mesh.castShadow=true;
    group.add(mesh);
  }
  group.position.set(LAYOUT.pot.pile.x,LAYOUT.pot.pile.y,LAYOUT.pot.pile.z);
  group.userData.kind='pile';
  return group;
}

function makeShovel(){
  const group=new THREE.Group();
  const handle=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,0.46,8),mat(0x8a5a32));
  handle.rotation.z=Math.PI/2.6;
  handle.position.set(-0.12,0.08,0);
  const scoop=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.03,0.16),mat(0xb7c0c8,{metalness:0.45,roughness:0.35}));
  scoop.position.set(0.14,0.02,0);
  group.add(handle,scoop);
  group.position.set(LAYOUT.pot.shovelHome.x,LAYOUT.pot.shovelHome.y,LAYOUT.pot.shovelHome.z);
  group.userData.kind='shovel';
  group.userData.home={...LAYOUT.pot.shovelHome};
  group.castShadow=true;
  return group;
}

function makeSaltBox(){
  const group=new THREE.Group();
  const box=new THREE.Mesh(new THREE.BoxGeometry(0.32,0.28,0.22),mat(0xf3f6fa));
  box.castShadow=true;
  const label=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.14,0.01),mat(0x2a6ca8));
  label.position.set(0,0.02,0.115);
  group.add(box,label);
  group.position.set(LAYOUT.pot.saltBox.x,LAYOUT.pot.saltBox.y+0.08,LAYOUT.pot.saltBox.z);
  group.userData.kind='salt-box';
  return group;
}

function makeSpoon(kind){
  const group=new THREE.Group();
  const handle=new THREE.Mesh(new THREE.CylinderGeometry(0.015,0.018,0.32,8),mat(kind==='taste'?0xd4c4a0:0xc9d0d6,{metalness:kind==='taste'?0.1:0.4,roughness:0.4}));
  handle.rotation.z=Math.PI/2.4;
  handle.position.set(-0.08,0.06,0);
  const bowl=new THREE.Mesh(new THREE.SphereGeometry(0.055,10,8,0,Math.PI*2,0,Math.PI/1.6),mat(0xdde3e8,{metalness:0.45,roughness:0.3}));
  bowl.rotation.x=Math.PI;
  bowl.position.set(0.12,0.03,0);
  group.add(handle,bowl);
  group.userData.bowl=bowl;
  group.userData.kind=kind==='salt'?'salt-spoon':'taste-spoon';
  group.castShadow=true;
  return group;
}

function makeSaltGrains(){
  const group=new THREE.Group();
  const geo=new THREE.SphereGeometry(0.015,6,6);
  const material=mat(0xf7f7f4);
  for(let i=0;i<16;i++){
    const mesh=new THREE.Mesh(geo,material);
    mesh.visible=false;
    mesh.userData.life=0;
    group.add(mesh);
  }
  return group;
}

export function createCookView(canvas,{reduced=false}={}){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!reduced,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,reduced?1.25:2));
  renderer.shadowMap.enabled=!reduced;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.setClearColor(0xf4efe6,1);
  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0xf4efe6,8,18);
  const camera=new THREE.PerspectiveCamera(42,1,0.1,50);
  const hemi=new THREE.HemisphereLight(0xfff4e8,0x7a6a58,0.9);
  const key=new THREE.DirectionalLight(0xfff3df,1.15);
  key.position.set(2.4,4.2,3.2);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  scene.add(hemi,key,new THREE.AmbientLight(0xffffff,0.28));

  const table=makeTable();
  const board=makeBoard();
  const scallion=makeScallion();
  const carrot=makeCarrot();
  const knife=makeKnife();
  const tableGroup=new THREE.Group();
  tableGroup.add(board,scallion,carrot,knife);
  const pot=makePot();
  const scallionPile=makePile('scallion');
  const carrotPile=makePile('carrot');
  const shovel=makeShovel();
  const saltBox=makeSaltBox();
  const saltSpoon=makeSpoon('salt');
  saltSpoon.position.set(LAYOUT.pot.saltSpoonHome.x,LAYOUT.pot.saltSpoonHome.y,LAYOUT.pot.saltSpoonHome.z);
  const tasteSpoon=makeSpoon('taste');
  tasteSpoon.position.set(0.85,0.16,0.7);
  tasteSpoon.visible=false;
  const potScallion=makeBits('scallion');
  potScallion.position.set(LAYOUT.pot.pot.x,LAYOUT.pot.pot.height*0.74,LAYOUT.pot.pot.z);
  const potCarrot=makeBits('carrot',6);
  potCarrot.position.set(LAYOUT.pot.pot.x,LAYOUT.pot.pot.height*0.74,LAYOUT.pot.pot.z);
  const grains=makeSaltGrains();
  const potGroup=new THREE.Group();
  potGroup.add(pot,scallionPile,carrotPile,shovel,saltBox,saltSpoon,tasteSpoon,potScallion,potCarrot,grains);
  scene.add(table,tableGroup,potGroup);

  const raycaster=new THREE.Raycaster();
  const pointer=new THREE.Vector2();
  let sceneKind='table';
  let lastCut=0;
  let knifeAnim=0;
  let pourAnim=null;
  let tasteAnim=0;
  let swirlSpin=0;
  const pickables=[];

  function refreshPickables(){
    pickables.length=0;
    if(sceneKind==='table'){
      pickables.push(scallion,carrot,knife);
    }else{
      pickables.push(pot,scallionPile,carrotPile,shovel);
      if(saltBox.visible)pickables.push(saltBox,saltSpoon);
      if(tasteSpoon.visible)pickables.push(tasteSpoon);
    }
  }

  function showScene(kind){
    sceneKind=kind;
    const tableOn=kind==='table';
    tableGroup.visible=tableOn;
    potGroup.visible=!tableOn;
    refreshPickables();
  }

  function syncVegetable(mesh,cuts,whole=true){
    const parts=mesh.userData.parts||[];
    if(mesh===scallion){
      parts.forEach((part,i)=>{
        part.visible=true;
        const gap=cuts>i?0.045:0;
        part.position.y=0;
        part.position.z=0;
        part.position.x=-0.36+i*0.18+(gap? (i-2)*0.02:0);
        part.rotation.z=gap?0.15*(i%2?1:-1):0;
      });
    }else{
      const body=mesh.userData.body;
      const tops=mesh.userData.tops;
      if(body)body.visible=cuts<5&&whole;
      if(tops)tops.visible=cuts<5&&whole;
      parts.forEach((part,i)=>{
        part.visible=cuts>i;
      });
    }
  }

  function resize(){
    const rect=canvas.getBoundingClientRect();
    const w=Math.max(1,rect.width);
    const h=Math.max(1,rect.height);
    renderer.setSize(w,h,false);
    applyCookCamera(camera,w/h,sceneKind);
  }

  function reset(state){
    lastCut=state.cutFlash||0;
    knifeAnim=0;
    pourAnim=null;
    tasteAnim=0;
    swirlSpin=0;
    shovel.position.set(LAYOUT.pot.shovelHome.x,LAYOUT.pot.shovelHome.y,LAYOUT.pot.shovelHome.z);
    saltSpoon.position.set(LAYOUT.pot.saltSpoonHome.x,LAYOUT.pot.saltSpoonHome.y,LAYOUT.pot.saltSpoonHome.z);
    tasteSpoon.position.set(0.85,0.16,0.7);
    syncFromState(state);
    resize();
    tick(0,state);
  }

  function syncFromState(state){
    const phase=state.phase;
    const tablePhase=phase===PHASE.CUT_SCALLION||phase===PHASE.CUT_CARROT||(state.transitioning&&(state.pendingPhase===PHASE.CUT_CARROT||state.pendingPhase===PHASE.CUT_SCALLION)&&phase!==PHASE.POT_FINISH);
    // Show the destination scene once a pot/table transition has been requested, after a brief lock; during transition keep the current phase's scene so the player sees the result.
    const kind=(phase===PHASE.CUT_SCALLION||phase===PHASE.CUT_CARROT)?'table':'pot';
    showScene(kind);
    scallion.visible=phase===PHASE.CUT_SCALLION;
    carrot.visible=phase===PHASE.CUT_CARROT;
    syncVegetable(scallion,state.scallionCuts);
    syncVegetable(carrot,state.carrotCuts,true);
    scallionPile.visible=phase===PHASE.POT_SCALLION&&!state.scallionInPot;
    carrotPile.visible=phase===PHASE.POT_FINISH&&!state.carrotInPot;
    potScallion.visible=!!state.scallionInPot&&kind==='pot';
    potCarrot.visible=!!state.carrotInPot&&kind==='pot';
    saltBox.visible=phase===PHASE.POT_FINISH||phase===PHASE.TASTE||phase===PHASE.DONE;
    saltSpoon.visible=saltBox.visible;
    tasteSpoon.visible=phase===PHASE.TASTE||phase===PHASE.DONE;
    if(state.held!=='shovel'&&!pourAnim)shovel.position.set(LAYOUT.pot.shovelHome.x,LAYOUT.pot.shovelHome.y,LAYOUT.pot.shovelHome.z);
    if(state.held!=='salt-spoon')saltSpoon.position.set(LAYOUT.pot.saltSpoonHome.x,LAYOUT.pot.saltSpoonHome.y,LAYOUT.pot.saltSpoonHome.z);
  }

  function spawnSaltPour(){
    grains.children.forEach((grain,i)=>{
      grain.visible=true;
      grain.position.set(LAYOUT.pot.pot.x+(Math.random()-0.5)*0.15,LAYOUT.pot.pot.height+0.35,LAYOUT.pot.pot.z+(Math.random()-0.5)*0.15);
      grain.userData.vx=(Math.random()-0.5)*0.25;
      grain.userData.vz=(Math.random()-0.5)*0.25;
      grain.userData.vy=-0.2;
      grain.userData.life=0.7+i*0.02;
    });
  }

  function tick(dt,state){
    if(!state)return {sceneKind};
    syncFromState(state);
    if(state.cutFlash!==lastCut){
      lastCut=state.cutFlash;
      knifeAnim=0.28;
    }
    if(knifeAnim>0){
      knifeAnim=Math.max(0,knifeAnim-dt);
      knife.rotation.z=-0.7*(knifeAnim/0.28);
    }else knife.rotation.z=0;

    if(state.lastPour&&(!pourAnim||pourAnim.id!==state.lastPour.kind+state.cutFlash)){
      pourAnim={id:state.lastPour.kind+state.cutFlash,kind:state.lastPour.kind,t:0};
    }
    if(pourAnim){
      pourAnim.t+=dt;
      const source=pourAnim.kind==='scallion'?scallionPile:carrotPile;
      const flying=pourAnim.kind==='scallion'?potScallion:potCarrot;
      flying.visible=true;
      const u=Math.min(1,pourAnim.t/0.45);
      flying.position.y=LAYOUT.pot.pot.height*0.74+Math.sin(u*Math.PI)*0.35;
      if(u>=1)pourAnim=null;
      source.visible=false;
    }

    if(state.lastSaltPour&&grains.userData.seen!==state.lastSaltPour){
      grains.userData.seen=state.lastSaltPour;
      spawnSaltPour();
    }
    grains.children.forEach(grain=>{
      if(!grain.visible)return;
      grain.userData.life-=dt;
      grain.userData.vy-=2.6*dt;
      grain.position.x+=grain.userData.vx*dt;
      grain.position.y+=grain.userData.vy*dt;
      grain.position.z+=grain.userData.vz*dt;
      if(grain.position.y<LAYOUT.pot.pot.height*0.7||grain.userData.life<=0)grain.visible=false;
    });

    const stirring=state.readyToStir||state.stirLaps>0||state.phase===PHASE.TASTE||state.phase===PHASE.DONE;
    if(stirring&&sceneKind==='pot'){
      const speed=0.4+state.stirLaps*0.35+(state.stirProgress||0);
      swirlSpin+=dt*speed;
      if(pot.userData.swirl)pot.userData.swirl.rotation.z=swirlSpin;
      [potScallion,potCarrot].forEach(group=>{
        group.children.forEach(bit=>{
          bit.userData.angle+=(bit.userData.speed||0.7)*dt*speed;
          const r=bit.userData.orbit||0.25;
          bit.position.x=Math.cos(bit.userData.angle)*r;
          bit.position.z=Math.sin(bit.userData.angle)*r;
        });
      });
    }

    if(state.tasteFlash&&tasteAnim>=0&&tasteSpoon.visible){
      if(grains.userData.taste!==state.tasteFlash){
        grains.userData.taste=state.tasteFlash;
        tasteAnim=0.001;
      }
      if(tasteAnim>0){
        tasteAnim+=dt;
        const u=Math.min(1,tasteAnim/0.7);
        const dip=Math.sin(u*Math.PI);
        tasteSpoon.position.set(0.2+0.2*(1-u),0.16+0.22*dip,0.15);
        tasteSpoon.rotation.z=-0.5*dip;
        if(u>=1)tasteAnim=0;
      }
    }
    renderer.render(scene,camera);
    return {sceneKind};
  }

  function pick(clientX,clientY){
    const rect=canvas.getBoundingClientRect();
    pointer.x=((clientX-rect.left)/Math.max(1,rect.width))*2-1;
    pointer.y=-((clientY-rect.top)/Math.max(1,rect.height))*2+1;
    raycaster.setFromCamera(pointer,camera);
    const hits=raycaster.intersectObjects(pickables,true);
    if(!hits.length)return null;
    let obj=hits[0].object;
    while(obj&&!obj.userData.kind)obj=obj.parent;
    return obj?.userData.kind||null;
  }

  function pointOnHold(clientX,clientY){
    const rect=canvas.getBoundingClientRect();
    return pointerOnPlane(camera,clientX,clientY,rect,HOLD_PLANE_Y);
  }

  function moveHeld(kind,clientX,clientY){
    const point=pointOnHold(clientX,clientY);
    if(!point)return null;
    const mesh=kind==='shovel'?shovel:kind==='salt-spoon'?saltSpoon:tasteSpoon;
    mesh.position.set(point.x,HOLD_PLANE_Y,point.z);
    return point;
  }

  function inspectReach(){
    return {
      shovelY:LAYOUT.pot.shovelHome.y,
      saltY:LAYOUT.pot.saltBox.y,
      holdY:HOLD_PLANE_Y,
      shovelLift:Math.abs(LAYOUT.pot.shovelHome.y-HOLD_PLANE_Y),
      saltLift:Math.abs(LAYOUT.pot.saltBox.y-HOLD_PLANE_Y)
    };
  }

  function dispose(){
    renderer.dispose();
    scene.traverse(obj=>{
      if(obj.geometry)obj.geometry.dispose();
      if(obj.material){
        if(Array.isArray(obj.material))obj.material.forEach(m=>m.dispose());
        else obj.material.dispose();
      }
    });
  }

  showScene('table');
  resize();
  return {resize,reset,tick,pick,moveHeld,pointOnHold,inspectReach,dispose,camera,scene};
}
