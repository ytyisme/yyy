import * as THREE from './three.module.js';
import {DEFAULT_LAYOUT, dropTargetFromPoint, packBerryPositions, TOTAL_BERRIES, BERRY_RADIUS, BRUSH_TIP_LOCAL_Y, BRUSH_HOLD_ORIGIN_Y, BERRY_HOLD_ORIGIN_Y, brushTipFromOrigin, brushTouchesBerry} from './wash-berries.mjs';
import {applyFittedCamera, computeFaucetStream, placeStreamMesh, STREAM_APPEARANCE, BASIN_WATER_APPEARANCE} from './wash-berries-stream.mjs';

const BERRY_R=BERRY_RADIUS;

function bowlShape(radius,height){
  const shape=new THREE.Shape();
  const pts=[];
  pts.push(new THREE.Vector2(radius*0.18,0.02));
  pts.push(new THREE.Vector2(radius*0.72,0.08));
  pts.push(new THREE.Vector2(radius,height));
  pts.push(new THREE.Vector2(radius+0.06,height));
  pts.push(new THREE.Vector2(radius+0.05,height-0.05));
  pts.push(new THREE.Vector2(radius*0.78,0.06));
  pts.push(new THREE.Vector2(0.08,0.02));
  const path=new THREE.Path();
  path.moveTo(0.02,0.02);
  for(const p of pts.slice().reverse())path.lineTo(p.x,p.y);
  // Use lathe of an inner+outer profile
  const profile=[
    new THREE.Vector2(0.04,0.015),
    new THREE.Vector2(radius*0.55,0.05),
    new THREE.Vector2(radius*0.92,height*0.72),
    new THREE.Vector2(radius,height),
    new THREE.Vector2(radius+0.07,height),
    new THREE.Vector2(radius+0.05,height-0.06),
    new THREE.Vector2(radius*0.86,height*0.72),
    new THREE.Vector2(radius*0.48,0.04),
    new THREE.Vector2(0.05,0)
  ];
  return new THREE.LatheGeometry(profile,48);
}

function makeBasin(color,radius,height){
  const geo=bowlShape(radius,height);
  const mat=new THREE.MeshStandardMaterial({
    color,roughness:0.28,metalness:0.08,envMapIntensity:0.6
  });
  const mesh=new THREE.Mesh(geo,mat);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  mesh.userData.kind='basin';
  return mesh;
}

function seedTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#d83a3a';
  ctx.fillRect(0,0,128,128);
  for(let i=0;i<80;i++){
    ctx.fillStyle=i%3===0?'#f0d36a':'#c48a2a';
    const x=Math.random()*128,y=Math.random()*128;
    ctx.beginPath();ctx.ellipse(x,y,2.2,1.3,Math.random()*Math.PI,0,Math.PI*2);ctx.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}

function makeStrawberry(){
  const group=new THREE.Group();
  const bodyGeo=new THREE.SphereGeometry(BERRY_R,18,14);
  bodyGeo.scale(1,1.18,1);
  const pos=bodyGeo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);
    const taper=1-Math.max(0,y)/(BERRY_R*1.18)*0.18;
    pos.setX(i,pos.getX(i)*taper);
    pos.setZ(i,pos.getZ(i)*taper);
  }
  bodyGeo.computeVertexNormals();
  const bodyMat=new THREE.MeshStandardMaterial({
    color:0x8a3a28,
    roughness:0.62,
    map:seedTexture()
  });
  const body=new THREE.Mesh(bodyGeo,bodyMat);
  body.castShadow=true;
  body.receiveShadow=true;
  body.userData.part='body';
  group.add(body);
  const dirt=new THREE.Mesh(
    new THREE.SphereGeometry(BERRY_R*1.02,14,12),
    new THREE.MeshStandardMaterial({color:0x5a3a24,roughness:0.9,transparent:true,opacity:0.55})
  );
  dirt.scale.set(1,1.18,1);
  dirt.userData.part='dirt';
  group.add(dirt);
  const calyx=new THREE.Mesh(
    new THREE.ConeGeometry(BERRY_R*0.55,BERRY_R*0.45,7),
    new THREE.MeshStandardMaterial({color:0x3f8a3a,roughness:0.7})
  );
  calyx.position.y=BERRY_R*1.15;
  calyx.castShadow=true;
  group.add(calyx);
  group.userData.kind='berry';
  group.userData.body=body;
  group.userData.dirt=dirt;
  return group;
}

function applyBerryCleanliness(mesh,item){
  const progress=item.washed?1:Math.max(0,Math.min(1,item.washProgress||0));
  const body=mesh.userData.body||mesh.children[0];
  const dirt=mesh.userData.dirt;
  if(body&&body.material){
    body.material.color.set(progress>=1?0xff5a4a:0x8a3a28);
    body.material.emissive=body.material.emissive||new THREE.Color(0x000000);
    body.material.emissive.set(progress>=1?0x221000:0x000000);
    body.material.emissiveIntensity=progress>=1?0.08:0;
  }
  if(dirt&&dirt.material){
    dirt.visible=progress<0.98;
    dirt.material.opacity=0.55*(1-progress);
  }
}

function makeBrush(){
  const group=new THREE.Group();
  const handle=new THREE.Mesh(
    new THREE.CylinderGeometry(0.03,0.035,0.55,10),
    new THREE.MeshStandardMaterial({color:0xc47a3a,roughness:0.55})
  );
  handle.position.y=0.34;
  const ferrule=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,0.06,10),new THREE.MeshStandardMaterial({color:0xb7c0c5,metalness:0.5,roughness:0.3}));
  ferrule.position.y=0.08;
  const bristles=new THREE.Mesh(
    new THREE.CylinderGeometry(0.07,0.05,0.16,12),
    new THREE.MeshStandardMaterial({color:0xe8d9b8,roughness:0.85})
  );
  bristles.position.y=-0.04;
  group.add(handle,ferrule,bristles);
  group.userData.kind='brush';
  group.castShadow=true;
  return group;
}

function packPositions(layout){
  return packBerryPositions(TOTAL_BERRIES,layout,BERRY_R);
}

export function createWashView(canvas,options={}){
  const reduced=!!options.reduced;
  const layout=options.layout||DEFAULT_LAYOUT;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!reduced,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,reduced?1.15:1.75));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=!reduced;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0xeef6fb);
  const camera=new THREE.PerspectiveCamera(42,1,0.1,50);
  const pivot=new THREE.Vector3(0,0.22,0.2);
  applyFittedCamera(camera,1,0);

  scene.add(new THREE.HemisphereLight(0xf7fbff,0x8a7a60,1.05));
  const sun=new THREE.DirectionalLight(0xfff4e6,1.35);
  sun.position.set(-2.4,4.2,2.2);
  sun.castShadow=!reduced;
  if(sun.castShadow){
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.camera.near=0.5;
    sun.shadow.camera.far=12;
    sun.shadow.camera.left=-4;
    sun.shadow.camera.right=4;
    sun.shadow.camera.top=4;
    sun.shadow.camera.bottom=-4;
  }
  scene.add(sun);

  const table=new THREE.Mesh(
    new THREE.BoxGeometry(5.2,0.08,3.4),
    new THREE.MeshStandardMaterial({color:0xd9c3a0,roughness:0.7})
  );
  table.position.y=-0.04;
  table.receiveShadow=true;
  table.userData.kind='table';
  scene.add(table);

  const dirtyBasin=makeBasin(0xcfe8f2,layout.dirty.radius,layout.dirty.height);
  dirtyBasin.position.set(layout.dirty.x,layout.dirty.y,layout.dirty.z);
  const cleanBasin=makeBasin(0xf4f7fb,layout.clean.radius,layout.clean.height);
  cleanBasin.position.set(layout.clean.x,layout.clean.y,layout.clean.z);
  scene.add(dirtyBasin,cleanBasin);

  const water=new THREE.Mesh(
    new THREE.CylinderGeometry(layout.dirty.radius*0.9,layout.dirty.radius*0.62,1,32),
    new THREE.MeshStandardMaterial({
      color:BASIN_WATER_APPEARANCE.color,
      transparent:true,
      opacity:BASIN_WATER_APPEARANCE.opacity,
      roughness:0.18,
      metalness:0.02,
      emissive:BASIN_WATER_APPEARANCE.emissive,
      emissiveIntensity:BASIN_WATER_APPEARANCE.emissiveIntensity,
      depthWrite:BASIN_WATER_APPEARANCE.depthWrite
    })
  );
  water.renderOrder=BASIN_WATER_APPEARANCE.renderOrder;
  water.position.set(layout.dirty.x,0,layout.dirty.z);
  water.visible=false;
  water.userData.kind='water';
  scene.add(water);

  const stream=new THREE.Mesh(
    new THREE.CylinderGeometry(STREAM_APPEARANCE.radiusTop,STREAM_APPEARANCE.radiusBottom,1,16),
    new THREE.MeshStandardMaterial({
      color:STREAM_APPEARANCE.color,
      transparent:true,
      opacity:STREAM_APPEARANCE.opacity,
      roughness:0.12,
      metalness:0.04,
      emissive:STREAM_APPEARANCE.emissive,
      emissiveIntensity:STREAM_APPEARANCE.emissiveIntensity,
      depthWrite:STREAM_APPEARANCE.depthWrite
    })
  );
  stream.visible=false;
  stream.renderOrder=STREAM_APPEARANCE.renderOrder;
  stream.userData.kind='stream';
  scene.add(stream);

  const overflowDrops=[];
  const dropGeo=new THREE.SphereGeometry(0.03,8,6);
  const dropMat=new THREE.MeshPhysicalMaterial({color:0x9ad8ff,transparent:true,opacity:0.55,roughness:0.1});
  for(let i=0;i<(reduced?6:12);i++){
    const drop=new THREE.Mesh(dropGeo,dropMat);
    drop.visible=false;
    drop.userData.vy=0;
    scene.add(drop);
    overflowDrops.push(drop);
  }

  const brush=makeBrush();
  const brushHome={x:layout.dirty.x,y:0.12,z:layout.dirty.z+layout.dirty.radius+0.16};
  brush.position.set(brushHome.x,brushHome.y,brushHome.z);
  brush.rotation.z=-0.35;
  scene.add(brush);

  const raycaster=new THREE.Raycaster();
  const pointer=new THREE.Vector2();
  const berryHoldPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-BERRY_HOLD_ORIGIN_Y);
  const brushHoldPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-BRUSH_HOLD_ORIGIN_Y);
  const holdHit=new THREE.Vector3();
  let berryMeshes=new Map();
  let bodies=new Map();
  let holding=null;
  let orbitYaw=0;
  let disposed=false;

  function resize(){
    const rect=canvas.getBoundingClientRect();
    const w=Math.max(1,rect.width);
    const h=Math.max(1,rect.height);
    renderer.setSize(w,h,false);
    applyFittedCamera(camera,w/h,orbitYaw);
  }

  function clearBerries(){
    for(const mesh of berryMeshes.values())scene.remove(mesh);
    berryMeshes=new Map();
    bodies=new Map();
  }

  function syncBerries(berries){
    const existing=new Set(berryMeshes.keys());
    for(const item of berries){
      existing.delete(item.id);
      if(!berryMeshes.has(item.id)){
        const mesh=makeStrawberry();
        mesh.userData.id=item.id;
        mesh.userData.kind='berry';
        scene.add(mesh);
        berryMeshes.set(item.id,mesh);
      }
      applyBerryCleanliness(berryMeshes.get(item.id),item);
    }
    for(const id of existing){
      scene.remove(berryMeshes.get(id));
      berryMeshes.delete(id);
      bodies.delete(id);
    }
  }

  function layoutBerries(berries){
    const spots=packPositions(layout);
    berries.forEach((item,index)=>{
      const p=spots[index]||spots[spots.length-1];
      const mesh=berryMeshes.get(item.id);
      if(!mesh)return;
      mesh.position.set(p.x,p.y,p.z);
      mesh.rotation.set(Math.random()*0.4,Math.random()*Math.PI,Math.random()*0.3);
      bodies.set(item.id,{
        x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0,settled:true,kind:'berry',id:item.id
      });
    });
    bodies.set('brush',{x:brushHome.x,y:brushHome.y,z:brushHome.z,vx:0,vy:0,vz:0,settled:true,kind:'brush'});
    brush.position.set(brushHome.x,brushHome.y,brushHome.z);
    brush.rotation.set(0,0,-0.2);
  }

  function pick(clientX,clientY){
    const rect=canvas.getBoundingClientRect();
    pointer.x=((clientX-rect.left)/rect.width)*2-1;
    pointer.y=-((clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(pointer,camera);
    const objects=[...berryMeshes.values(),brush,dirtyBasin,cleanBasin,table];
    const hits=raycaster.intersectObjects(objects,true);
    if(!hits.length)return null;
    const first=hits[0];
    let obj=first.object;
    while(obj&&!obj.userData.kind&&obj.parent)obj=obj.parent;
    if(!obj||!obj.userData.kind)return null;
    if(obj.userData.kind==='berry'||obj.userData.kind==='brush'){
      return {type:obj.userData.kind,id:obj.userData.id,point:first.point,distance:first.distance};
    }
    return {type:obj.userData.kind,point:first.point,distance:first.distance};
  }

  function pointerOnHoldPlane(clientX,clientY,plane){
    const rect=canvas.getBoundingClientRect();
    pointer.x=((clientX-rect.left)/rect.width)*2-1;
    pointer.y=-((clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(pointer,camera);
    const ok=raycaster.ray.intersectPlane(plane,holdHit);
    return ok?holdHit.clone():null;
  }

  function startHold(target){
    holding=target;
    if(target.type==='berry'){
      const body=bodies.get(target.id);
      if(body){body.settled=true;body.vx=body.vy=body.vz=0;}
    }
    if(target.type==='brush'){
      const body=bodies.get('brush');
      if(body){body.settled=true;body.vx=body.vy=body.vz=0;}
      brush.rotation.set(0.2,0,0);
    }
  }

  function moveHold(clientX,clientY){
    if(!holding)return;
    const plane=holding.type==='brush'?brushHoldPlane:berryHoldPlane;
    const point=pointerOnHoldPlane(clientX,clientY,plane);
    if(!point)return;
    if(holding.type==='berry'){
      point.y=BERRY_HOLD_ORIGIN_Y;
      const mesh=berryMeshes.get(holding.id);
      const body=bodies.get(holding.id);
      if(mesh)mesh.position.copy(point);
      if(body){body.x=point.x;body.y=point.y;body.z=point.z;}
    }else if(holding.type==='brush'){
      point.y=BRUSH_HOLD_ORIGIN_Y;
      brush.position.copy(point);
      brush.rotation.set(0.2,0,0);
      const body=bodies.get('brush');
      if(body){body.x=point.x;body.y=point.y;body.z=point.z;}
    }
  }

  function releaseHold(){
    const current=holding;
    holding=null;
    if(!current)return null;
    if(current.type==='berry'){
      const body=bodies.get(current.id);
      if(body){body.settled=false;body.vy=0;}
    }else if(current.type==='brush'){
      const body=bodies.get('brush');
      if(body){body.settled=false;body.vy=0;}
    }
    return current;
  }

  function orbitBy(dx){
    orbitYaw+=dx*0.005;
    applyFittedCamera(camera,camera.aspect,orbitYaw);
  }

  function underStream(x,z,streamOn){
    if(!streamOn||!stream.visible)return false;
    const dx=x-stream.position.x;
    const dz=z-layout.dirty.z;
    return dx*dx+dz*dz<=0.09*0.09;
  }

  function inDirtyWater(x,y,z,level){
    if(level<=0.02)return false;
    const dx=x-layout.dirty.x;
    const dz=z-layout.dirty.z;
    const waterY=layout.dirty.y+0.04+level*layout.dirty.height*0.86;
    return dx*dx+dz*dz<=(layout.dirty.radius*0.9)**2&&y<waterY+0.04;
  }

  function brushContacts(id){
    const mesh=berryMeshes.get(id);
    if(!mesh)return false;
    brush.updateMatrixWorld();
    const tip=new THREE.Vector3(0,BRUSH_TIP_LOCAL_Y,0).applyMatrix4(brush.matrixWorld);
    return brushTouchesBerry(tip,mesh.position);
  }

  function collideBin(body,bin,kind){
    const dx=body.x-bin.x;
    const dz=body.z-bin.z;
    const dist=Math.hypot(dx,dz);
    const inner=bin.radius-0.08;
    const rim=bin.y+bin.height;
    if(dist<inner&&body.y<rim+0.12){
      const floor=bin.y+0.08;
      if(body.y<floor){body.y=floor;body.vy=Math.max(0,body.vy);}
      return kind;
    }
    if(dist<bin.radius+0.04&&body.y<rim+0.05&&dist>inner){
      const nx=dx/Math.max(dist,1e-4),nz=dz/Math.max(dist,1e-4);
      body.x=bin.x+nx*(inner-0.01);
      body.z=bin.z+nz*(inner-0.01);
    }
    return null;
  }

  function stepBody(body,dt){
    if(holding&&((holding.type==='berry'&&holding.id===body.id)||(holding.type==='brush'&&body.kind==='brush')))return;
    if(body.settled)return;
    body.vy-=9.2*0.55*dt;
    body.x+=body.vx*dt;
    body.y+=body.vy*dt;
    body.z+=body.vz*dt;
    body.vx*=0.98;
    body.vz*=0.98;
    if(body.y<BERRY_R){
      body.y=BERRY_R;
      body.vy*=-0.18;
      body.vx*=0.72;
      body.vz*=0.72;
    }
    collideBin(body,layout.dirty,'dirty-basin');
    collideBin(body,layout.clean,'clean-basin');
    const speed=Math.hypot(body.vx,body.vy,body.vz);
    if(speed<0.08&&body.y<=BERRY_R+0.12){
      body.vx=body.vy=body.vz=0;
      body.settled=true;
    }else if(speed<0.12){
      const target=dropTargetFromPoint(body.x,body.z,body.y,layout);
      if(target!=='loose'&&body.y<(layout.dirty.height+0.2)){
        body.vx=body.vy=body.vz=0;
        body.settled=true;
      }
    }
    if(body.kind==='berry'){
      const mesh=berryMeshes.get(body.id);
      if(mesh)mesh.position.set(body.x,body.y,body.z);
    }else{
      brush.position.set(body.x,body.y,body.z);
    }
  }

  function settleTarget(id){
    const body=bodies.get(id);
    if(!body||!body.settled)return null;
    return dropTargetFromPoint(body.x,body.z,body.y,layout);
  }

  function updateWater(snapshot){
    const level=snapshot.waterLevel;
    if(level<=0.001){
      water.visible=false;
    }else{
      water.visible=true;
      const h=Math.max(0.04,level*layout.dirty.height*0.86);
      water.scale.set(1,h,1);
      water.position.set(layout.dirty.x,layout.dirty.y+h/2+0.03,layout.dirty.z);
    }
    if(snapshot.faucetOn){
      const placed=computeFaucetStream(camera,layout,level);
      placeStreamMesh(stream,placed);
    }else{
      stream.visible=false;
    }
    overflowDrops.forEach((drop,index)=>{
      if(!snapshot.overflowing){
        drop.visible=false;
        return;
      }
      if(!drop.visible||drop.position.y<0){
        const angle=-Math.PI/2+(index/overflowDrops.length-0.5)*0.8;
        drop.position.set(
          layout.dirty.x+Math.cos(angle)*layout.dirty.radius,
          layout.dirty.y+layout.dirty.height+0.02,
          layout.dirty.z+Math.sin(angle)*layout.dirty.radius*0.4
        );
        drop.userData.vy=-0.4-Math.random()*0.6;
        drop.visible=true;
      }
      drop.userData.vy-=6*0.016;
      drop.position.y+=drop.userData.vy*0.016;
    });
  }

  function tick(dt,snapshot){
    if(disposed)return {landed:[],waterInfo:[]};
    if(snapshot?.berries)syncBerries(snapshot.berries);
    updateWater(snapshot);
    const landed=[];
    for(const body of bodies.values()){
      const was=body.settled;
      stepBody(body,dt);
      if(!was&&body.settled&&body.kind==='berry'){
        landed.push({id:body.id,target:settleTarget(body.id)});
      }
    }
    const waterInfo=[];
    if(snapshot.faucetOn||snapshot.waterLevel>0){
      for(const item of snapshot.berries){
        const body=bodies.get(item.id);
        if(!body)continue;
        waterInfo.push({
          id:item.id,
          inWater:inDirtyWater(body.x,body.y,body.z,snapshot.waterLevel),
          underStream:underStream(body.x,body.z,snapshot.faucetOn),
          contact:snapshot.held?.type==='brush'&&brushContacts(item.id)
        });
      }
    }else if(snapshot.held?.type==='brush'){
      for(const item of snapshot.berries){
        if(brushContacts(item.id))waterInfo.push({id:item.id,inWater:false,underStream:false,contact:true});
      }
    }
    renderer.render(scene,camera);
    return {landed,waterInfo};
  }

  function reset(berries){
    holding=null;
    syncBerries(berries);
    layoutBerries(berries);
  }

  function dispose(){
    disposed=true;
    holding=null;
    clearBerries();
    renderer.dispose();
  }

  resize();
  return {
    resize,
    pick,
    startHold,
    moveHold,
    releaseHold,
    orbitBy,
    tick,
    reset,
    dispose,
    brushContacts,
    dropTargetFromPoint:(x,z,y)=>dropTargetFromPoint(x,z,y,layout),
    inspectStream(){
      return {
        visible:!!stream.visible,
        position:stream.position.toArray(),
        length:stream.scale.y,
        appearance:STREAM_APPEARANCE
      };
    }
  };
}
