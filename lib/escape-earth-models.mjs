import {SHOP} from "./escape-earth.mjs";

export const METERS={
  unit:1,
  humanHeight:1.78,
  shoulderWidth:0.46,
  headDiameter:0.23,
  railGauge:1.435,
  trainLength:23.5,
  trainWidth:3.05,
  trainHeight:3.7,
  carLength:4.6,
  carWidth:1.9,
  carHeight:1.35,
  hoverGap:0.46,
  roadWidth:8.4,
  sidewalkWidth:3.2
};

export function pbr(THREE,maps={},opts={}){
  const mat=new THREE.MeshStandardMaterial({
    color:opts.color??0xffffff,
    map:maps.map||null,
    normalMap:maps.normalMap||null,
    roughnessMap:maps.roughnessMap||null,
    roughness:opts.roughness??(maps.roughnessMap?1:0.6),
    metalness:opts.metalness??0.08,
    envMapIntensity:opts.envMapIntensity??0.8,
    emissive:opts.emissive||0x000000,
    emissiveIntensity:opts.emissiveIntensity||0,
    transparent:!!opts.transparent,
    opacity:opts.opacity??1,
    side:opts.side||THREE.FrontSide
  });
  if(opts.normalScale&&mat.normalMap)mat.normalScale.set(opts.normalScale,opts.normalScale);
  return mat;
}

export function addMesh(THREE,parent,geo,mat,x,y,z,rx=0,ry=0,rz=0){
  const m=new THREE.Mesh(geo,mat);
  m.position.set(x,y,z);
  m.rotation.set(rx,ry,rz);
  m.castShadow=true;m.receiveShadow=true;
  parent.add(m);
  return m;
}

export function countTriangles(root){
  let n=0;
  root.traverse(obj=>{
    const g=obj.geometry;
    if(!g)return;
    const inst=obj.isInstancedMesh?obj.count:1;
    if(g.index)n+=(g.index.count/3)*inst;
    else if(g.attributes&&g.attributes.position)n+=(g.attributes.position.count/3)*inst;
  });
  return Math.round(n);
}

export function boundingBox(root){
  const box=new root.constructor?null:null;
  // Use a simple traverse if THREE.Box3 is passed via object userData
  const boxes=[];
  root.traverse(obj=>{
    if(obj.geometry&&obj.geometry.computeBoundingBox){
      if(!obj.geometry.boundingBox)obj.geometry.computeBoundingBox();
      if(obj.geometry.boundingBox)boxes.push(obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld));
    }
  });
  return boxes;
}

export function boundingSize(THREE,root){
  root.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(root);
  const size=new THREE.Vector3();
  box.getSize(size);
  return {min:{x:box.min.x,y:box.min.y,z:box.min.z},max:{x:box.max.x,y:box.max.y,z:box.max.z},size:{x:size.x,y:size.y,z:size.z}};
}

function limb(THREE,mat,len,r=0.05){
  const geo=THREE.CapsuleGeometry?new THREE.CapsuleGeometry(r,Math.max(0.08,len-2*r),6,8):new THREE.CylinderGeometry(r,r,len,8);
  const m=new THREE.Mesh(geo,mat);
  m.castShadow=true;m.receiveShadow=true;
  if(THREE.CapsuleGeometry)m.position.y=-len/2;
  else m.position.y=-len/2;
  const g=new THREE.Group();
  g.add(m);
  return g;
}

export function createHuman(THREE,mats,opts={}){
  const helmet=!!opts.helmet;
  const skin=mats.skin||new THREE.MeshStandardMaterial({color:0xc68642,roughness:0.55,metalness:0.02});
  const suit=mats.suit||new THREE.MeshStandardMaterial({color:helmet?0xe8edf2:0x8aa3c0,roughness:0.48,metalness:0.12});
  const dark=mats.dark||new THREE.MeshStandardMaterial({color:0x2a3340,roughness:0.4,metalness:0.25});
  const visor=mats.visor||new THREE.MeshPhysicalMaterial({color:0x16324d,metalness:0.85,roughness:0.08,transparent:true,opacity:0.72,envMapIntensity:1.2});
  const root=new THREE.Group();
  root.name=opts.name||"human";
  const hips=new THREE.Group();hips.position.y=0.96;root.add(hips);
  const leftLeg=limb(THREE,suit,0.44,helmet?0.07:0.055);leftLeg.position.set(-0.09,0,0);hips.add(leftLeg);
  const leftLower=limb(THREE,suit,0.42,helmet?0.065:0.05);leftLower.position.y=-0.44;leftLeg.add(leftLower);
  const lfoot=addMesh(THREE,leftLower,new THREE.BoxGeometry(0.11,0.08,0.24),dark,0,-0.42,0.04);
  const rightLeg=limb(THREE,suit,0.44,helmet?0.07:0.055);rightLeg.position.set(0.09,0,0);hips.add(rightLeg);
  const rightLower=limb(THREE,suit,0.42,helmet?0.065:0.05);rightLower.position.y=-0.44;rightLeg.add(rightLower);
  addMesh(THREE,rightLower,new THREE.BoxGeometry(0.11,0.08,0.24),dark,0,-0.42,0.04);
  const spine=new THREE.Group();spine.position.y=0.02;hips.add(spine);
  addMesh(THREE,spine,new THREE.BoxGeometry(helmet?0.36:0.32,0.28,0.18),suit,0,0.16,0);
  const chest=new THREE.Group();chest.position.y=0.30;spine.add(chest);
  addMesh(THREE,chest,new THREE.BoxGeometry(helmet?0.44:0.38,0.36,0.22),suit,0,0.16,0);
  const lArm=limb(THREE,suit,0.30,helmet?0.055:0.045);lArm.position.set(-0.24,0.22,0);chest.add(lArm);
  const lFore=limb(THREE,suit,0.28,helmet?0.05:0.042);lFore.position.y=-0.30;lArm.add(lFore);
  addMesh(THREE,lFore,new THREE.BoxGeometry(0.08,0.1,0.1),helmet?suit:skin,0,-0.32,0);
  const rArm=limb(THREE,suit,0.30,helmet?0.055:0.045);rArm.position.set(0.24,0.22,0);chest.add(rArm);
  const rFore=limb(THREE,suit,0.28,helmet?0.05:0.042);rFore.position.y=-0.30;rArm.add(rFore);
  addMesh(THREE,rFore,new THREE.BoxGeometry(0.08,0.1,0.1),helmet?suit:skin,0,-0.32,0);
  const neck=addMesh(THREE,chest,new THREE.CylinderGeometry(0.05,0.06,0.1,8),helmet?suit:skin,0,0.38,0);
  const head=new THREE.Group();head.position.set(0,0.52,0);chest.add(head);
  addMesh(THREE,head,new THREE.SphereGeometry(helmet?0.13:0.115,16,12),helmet?suit:skin,0,0,0);
  if(helmet){
    const glass=new THREE.Mesh(new THREE.SphereGeometry(0.125,16,12,0.2,Math.PI*1.6,0.45,1.15),visor);
    glass.position.set(0,0,0.02);head.add(glass);
    const ring=addMesh(THREE,head,new THREE.TorusGeometry(0.125,0.012,8,16),dark,0,-0.02,0,Math.PI/2,0,0);
    const pack=addMesh(THREE,chest,new THREE.BoxGeometry(0.32,0.38,0.14),dark,0,0.12,-0.18);
    pack.name="pack";
    const hose=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12,0.2,-0.18),new THREE.Vector3(0.16,0.34,-0.08),new THREE.Vector3(0.08,0.42,0.02)
    ]),8,0.015,6,false),dark);
    chest.add(hose);
  }
  root.userData={hips,leftLeg,leftLower,rightLeg,rightLower,spine,chest,lArm,lFore,rArm,rFore,head,height:METERS.humanHeight};
  return root;
}

export function poseHuman(human,kind,t=0){
  const d=human&&human.userData; if(!d)return;
  const wave=kind==="wave";
  const walk=kind==="walk";
  const point=kind==="point";
  const gasp=kind==="gasp"||kind==="gaspOne";
  const photo=kind==="photo";
  const hug=kind==="hug"||kind==="hugA"||kind==="hugB";
  const stand=kind==="stand"||(!wave&&!walk&&!point&&!gasp&&!photo&&!hug);
  if(d.rFore)d.rFore.rotation.set(0,0,0);
  if(d.lFore)d.lFore.rotation.set(0,0,0);
  if(d.rArm)d.rArm.rotation.set(0,0,wave?0.15:0.08);
  if(d.lArm)d.lArm.rotation.set(0,0,wave?-0.15:-0.08);
  if(d.head)d.head.rotation.set(0,0,0);
  if(wave){
    d.rArm.rotation.x=-1.15+Math.sin(t*4)*0.25;
    d.rFore.rotation.x=-0.4;
  }else if(walk){
    d.rArm.rotation.x=Math.sin(t*6)*0.45;
    d.lArm.rotation.x=-Math.sin(t*6)*0.45;
  }else if(point){
    const left=d.pointHand==="left";
    const arm=left?d.lArm:d.rArm;
    const fore=left?d.lFore:d.rFore;
    if(arm){arm.rotation.x=-2.05+Math.sin(t*1.1)*0.08;arm.rotation.z=left?-0.18:0.18;}
    if(fore)fore.rotation.x=-0.2;
    if(d.head)d.head.rotation.x=-0.42;
  }else if(gasp){
    d.rArm.rotation.set(-1.32,0,0.42);
    d.rFore.rotation.set(-1.5,0,-0.18);
    if(kind!=="gaspOne"){
      d.lArm.rotation.set(-1.32,0,-0.42);
      d.lFore.rotation.set(-1.5,0,0.18);
    }else d.lArm.rotation.x=-0.18;
    if(d.head)d.head.rotation.x=-0.34+Math.sin(t*1.6)*0.04;
  }else if(photo){
    d.rArm.rotation.set(-1.52,0.1,0.22);
    d.rFore.rotation.set(-1.2,0,0);
    d.lArm.rotation.set(-1.15,0,-0.32);
    d.lFore.rotation.set(-0.85,0,0);
    if(d.head)d.head.rotation.x=-0.38;
  }else{
    d.rArm.rotation.x=-0.12;
    d.lArm.rotation.x=-0.12;
  }
  if(hug){
    const side=kind==="hugB"?-1:1;
    d.rArm.rotation.set(-1.12,0,0.72);
    d.rFore.rotation.set(-0.95,0,0.15);
    d.lArm.rotation.set(-1.12,0,-0.72);
    d.lFore.rotation.set(-0.95,0,-0.15);
    if(d.head)d.head.rotation.set(-0.12,side*0.18,0);
    d.hips.rotation.y=side*0.1;
  }
  d.leftLeg.rotation.x=walk?Math.sin(t*6)*0.5:0.05;
  d.rightLeg.rotation.x=walk?-Math.sin(t*6)*0.5:0.05;
  if(!hug)d.hips.rotation.y=stand?0:Math.sin(t*3)*0.04;
  if(d.phone)d.phone.visible=!!photo;
}

export function createTrack(THREE,mats,length=42){
  const g=new THREE.Group();g.name="track";
  const rail=mats.metal||new THREE.MeshStandardMaterial({color:0x9aa3ad,metalness:0.85,roughness:0.28});
  const wood=mats.sleeper||new THREE.MeshStandardMaterial({color:0x4a3424,roughness:0.86,metalness:0.02});
  const gauge=METERS.railGauge/2;
  addMesh(THREE,g,new THREE.BoxGeometry(0.07,0.1,length),rail,-gauge,0.12,length/2);
  addMesh(THREE,g,new THREE.BoxGeometry(0.1,0.04,length),rail,-gauge,0.18,length/2);
  addMesh(THREE,g,new THREE.BoxGeometry(0.07,0.1,length),rail,gauge,0.12,length/2);
  addMesh(THREE,g,new THREE.BoxGeometry(0.1,0.04,length),rail,gauge,0.18,length/2);
  const count=Math.floor(length/0.65);
  const geo=new THREE.BoxGeometry(1.7,0.08,0.22);
  const inst=new THREE.InstancedMesh(geo,wood,count);
  inst.castShadow=true;inst.receiveShadow=true;
  const dummy=new THREE.Object3D();
  for(let i=0;i<count;i++){
    dummy.position.set(0,0.05,0.3+i*0.65);
    dummy.updateMatrix();
    inst.setMatrixAt(i,dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate=true;
  g.add(inst);
  return g;
}

export function createTrain(THREE,mats){
  const g=new THREE.Group();g.name="train";
  const metal=mats.metal||new THREE.MeshStandardMaterial({color:0xd8dee6,metalness:0.55,roughness:0.32});
  const dark=mats.dark||new THREE.MeshStandardMaterial({color:0x1c2733,metalness:0.4,roughness:0.35});
  const glass=mats.glass||new THREE.MeshPhysicalMaterial({color:0x9ec7e6,metalness:0.2,roughness:0.08,transparent:true,opacity:0.38,envMapIntensity:1});
  const accent=mats.accent||new THREE.MeshStandardMaterial({color:0x1d4f91,metalness:0.3,roughness:0.4});
  const L=METERS.trainLength,W=METERS.trainWidth,H=METERS.trainHeight;
  addMesh(THREE,g,new THREE.BoxGeometry(W,H-0.6,L-1.4),metal,0,1.55+0.1,0);
  addMesh(THREE,g,new THREE.BoxGeometry(W-0.15,0.25,L-0.2),accent,0,H-0.05,0);
  // nose
  addMesh(THREE,g,new THREE.BoxGeometry(W-0.2,H-1.0,1.4),metal,0,1.7,L/2-0.4);
  addMesh(THREE,g,new THREE.BoxGeometry(W-0.4,0.8,0.08),glass,0,2.35,L/2+0.28);
  // side windows
  for(const z of [-8,-4,0,4,7.2]){
    addMesh(THREE,g,new THREE.BoxGeometry(0.06,0.85,1.6),glass,W/2-0.01,2.25,z);
    addMesh(THREE,g,new THREE.BoxGeometry(0.06,0.85,1.6),glass,-W/2+0.01,2.25,z);
  }
  const doorFrame=addMesh(THREE,g,new THREE.BoxGeometry(0.08,2.05,1.05),dark,-W/2,1.35,6.2);
  const door=new THREE.Group();door.name="train-door";
  door.position.set(-W/2,0.35,6.2);
  addMesh(THREE,door,new THREE.BoxGeometry(0.05,1.95,0.92),metal,0,1.0,0);
  addMesh(THREE,door,new THREE.BoxGeometry(0.04,0.7,0.55),glass,0.01,1.25,0);
  g.add(door);
  // bogies
  for(const z of [-7.5,7.2]){
    const bogie=new THREE.Group();bogie.position.set(0,0.32,z);g.add(bogie);
    addMesh(THREE,bogie,new THREE.BoxGeometry(2.3,0.18,2.2),dark,0,0,0);
    for(const x of [-0.95,0.95])for(const dz of [-0.7,0.7]){
      addMesh(THREE,bogie,new THREE.CylinderGeometry(0.38,0.38,0.18,12),dark,x, -0.1, dz, 0,0,Math.PI/2);
    }
  }
  // interior, visible through the open door
  const interior=new THREE.Group();interior.position.set(0,0.55,6.2);g.add(interior);
  addMesh(THREE,interior,new THREE.BoxGeometry(W-0.3,0.06,3.2),mats.floor||new THREE.MeshStandardMaterial({color:0x5a5048,roughness:0.8}),0,0.4,0);
  for(const x of [-0.7,0.7]){
    addMesh(THREE,interior,new THREE.BoxGeometry(0.5,0.45,0.5),accent,x,0.7,-0.7);
    addMesh(THREE,interior,new THREE.BoxGeometry(0.5,0.45,0.5),accent,x,0.7,0.7);
  }
  addMesh(THREE,interior,new THREE.CylinderGeometry(0.025,0.025,2.4,8),dark,0,1.7,0,0,0,Math.PI/2);
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.04,1.2),new THREE.MeshStandardMaterial({color:0xfff3d0,emissive:0xffe6b0,emissiveIntensity:0.8}));
  lamp.position.set(0,2.55,0);interior.add(lamp);
  g.userData={door,interior};
  return g;
}

export function createHoverCar(THREE,mats,color=0x3a7bd4){
  const g=new THREE.Group();g.name="hover-car";
  const bodyMat=new THREE.MeshStandardMaterial({color,metalness:0.72,roughness:0.22,envMapIntensity:1});
  const dark=mats.dark||new THREE.MeshStandardMaterial({color:0x1a1e24,metalness:0.6,roughness:0.3});
  const glass=mats.glass||new THREE.MeshPhysicalMaterial({color:0xb7ddf5,metalness:0.2,roughness:0.06,transparent:true,opacity:0.45});
  const glow=new THREE.MeshStandardMaterial({color:0x7ad7ff,emissive:0x4ccfff,emissiveIntensity:0.95,roughness:0.25});
  const lamp=new THREE.MeshStandardMaterial({color:0xffe6a3,emissive:0xffc86a,emissiveIntensity:1.1});
  const L=METERS.carLength,W=METERS.carWidth,H=METERS.carHeight;
  addMesh(THREE,g,new THREE.BoxGeometry(L*0.92,H*0.32,W*0.92),bodyMat,0,METERS.hoverGap+0.42,0);
  addMesh(THREE,g,new THREE.BoxGeometry(L*0.55,H*0.28,W*0.82),bodyMat,-0.15,METERS.hoverGap+0.72,0);
  addMesh(THREE,g,new THREE.BoxGeometry(L*0.42,H*0.22,W*0.72),glass,-0.05,METERS.hoverGap+0.8,0);
  addMesh(THREE,g,new THREE.BoxGeometry(0.08,0.08,W*0.55),lamp,L*0.44,METERS.hoverGap+0.46,0);
  addMesh(THREE,g,new THREE.BoxGeometry(0.08,0.06,W*0.2),glow,-L*0.42,METERS.hoverGap+0.44,0.55);
  addMesh(THREE,g,new THREE.BoxGeometry(0.08,0.06,W*0.2),glow,-L*0.42,METERS.hoverGap+0.44,-0.55);
  const plate=addMesh(THREE,g,new THREE.BoxGeometry(L*0.7,0.04,W*0.7),dark,0,METERS.hoverGap+0.12,0);
  plate.name="undercarriage";
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.05,8,20),glow);
  ring.rotation.x=Math.PI/2;ring.position.set(-0.2,METERS.hoverGap+0.08,0);g.add(ring);
  g.userData={baseY:METERS.hoverGap};
  return g;
}

export function createBuilding(THREE,mats,opts={}){
  const g=new THREE.Group();
  const w=opts.w||10,d=opts.d||9,h=opts.h||18,brick=!!opts.brick;
  const wall=brick?(mats.brick||mats.wall): (mats.wall||mats.brick);
  const trim=mats.concrete||wall;
  addMesh(THREE,g,new THREE.BoxGeometry(w+0.4,0.8,d+0.4),trim,0,0.4,0);
  addMesh(THREE,g,new THREE.BoxGeometry(w,h-0.8,d),wall||new THREE.MeshStandardMaterial({color:0x8b8f97,roughness:0.7}),0,h/2,0);
  addMesh(THREE,g,new THREE.BoxGeometry(w+0.3,0.25,d+0.3),trim,0,h,0);
  // storefront
  const glass=mats.glass||new THREE.MeshPhysicalMaterial({color:0x9ec7e6,transparent:true,opacity:0.4,roughness:0.1,metalness:0.15});
  addMesh(THREE,g,new THREE.BoxGeometry(w*0.7,2.1,0.08),glass,0,1.6,d/2+0.02);
  const winMat=new THREE.MeshStandardMaterial({color:0xffe3a8,emissive:0xffc56a,emissiveIntensity:opts.lit?0.55:0.08,roughness:0.3});
  const cols=Math.max(3,Math.floor(w/2.1)), rows=Math.max(3,Math.floor((h-3)/2.3));
  const win=new THREE.InstancedMesh(new THREE.BoxGeometry(0.7,1.05,0.06),winMat,cols*rows*2);
  const dummy=new THREE.Object3D();
  let i=0;
  for(const side of [-1,1]){
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      dummy.position.set((c-(cols-1)/2)*1.7, 2.8+r*2.15, side*(d/2+0.04));
      dummy.rotation.set(0,0,0);
      dummy.updateMatrix();
      win.setMatrixAt(i++,dummy.matrix);
    }
  }
  win.instanceMatrix.needsUpdate=true;
  win.castShadow=false;win.receiveShadow=true;
  g.add(win);
  return g;
}

export function createLamp(THREE,mats){
  const g=new THREE.Group();
  const dark=mats.dark||new THREE.MeshStandardMaterial({color:0x30343a,metalness:0.6,roughness:0.35});
  const lit=new THREE.MeshStandardMaterial({color:0xfff1c8,emissive:0xffe7a3,emissiveIntensity:0.85});
  addMesh(THREE,g,new THREE.CylinderGeometry(0.06,0.08,4.4,8),dark,0,2.2,0);
  addMesh(THREE,g,new THREE.BoxGeometry(1.1,0.07,0.08),dark,0.45,4.4,0);
  addMesh(THREE,g,new THREE.BoxGeometry(0.32,0.1,0.32),lit,0.9,4.28,0);
  return g;
}

export function createShopStall(THREE,mats,item,x=0,z=0){
  const g=new THREE.Group();
  g.name="shop-"+item.id;
  g.userData.shopId=item.id;
  const wall=mats.wall||new THREE.MeshStandardMaterial({color:0xe9e3d6,roughness:0.55});
  const wood=mats.sleeper||new THREE.MeshStandardMaterial({color:0x6a5138,roughness:0.7});
  const glass=mats.glass||new THREE.MeshPhysicalMaterial({color:0xcfe8f8,transparent:true,opacity:0.35,roughness:0.08});
  const kiosk=addMesh(THREE,g,new THREE.BoxGeometry(2.2,2.4,1.8),wall,0,1.2,0);
  kiosk.userData.shopId=item.id;
  addMesh(THREE,g,new THREE.BoxGeometry(2.3,0.08,1.9),wood,0,2.42,0);
  const pane=addMesh(THREE,g,new THREE.BoxGeometry(1.6,1.2,0.05),glass,0,1.4,0.92);
  pane.userData.shopId=item.id;
  const sign=addMesh(THREE,g,new THREE.BoxGeometry(1.9,0.36,0.06),new THREE.MeshStandardMaterial({color:0x2c6cb0,emissive:0x1a4d8c,emissiveIntensity:0.4}),0,2.55,0.7);
  sign.userData.shopId=item.id;
  const goods=createShopGood(THREE,mats,item.id);
  goods.position.set(0,1.05,0.55);
  goods.traverse(o=>{if(o.userData)o.userData.shopId=item.id;});
  g.add(goods);
  g.position.set(x,0,z);
  return g;
}

export function createShopGood(THREE,mats,id){
  const g=new THREE.Group();g.name="good-"+id;
  const metal=mats.metal||new THREE.MeshStandardMaterial({color:0xc5ccd3,metalness:0.7,roughness:0.3});
  const cloth=new THREE.MeshStandardMaterial({color:0x3d6a4f,roughness:0.8,metalness:0});
  const ceramic=new THREE.MeshStandardMaterial({color:0xf3efe6,roughness:0.35,metalness:0});
  if(id==="badge"){
    addMesh(THREE,g,new THREE.CylinderGeometry(0.12,0.12,0.03,16),metal,0,0.12,0);
    addMesh(THREE,g,new THREE.CircleGeometry(0.09,16),new THREE.MeshStandardMaterial({color:0xc9a227,metalness:0.6,roughness:0.3}),0,0.14,0,-Math.PI/2);
  }else if(id==="tea"){
    addMesh(THREE,g,new THREE.CylinderGeometry(0.07,0.06,0.12,12),ceramic,0,0.1,0);
    addMesh(THREE,g,new THREE.CylinderGeometry(0.055,0.055,0.02,12),new THREE.MeshStandardMaterial({color:0x5b2e0c,roughness:0.4}),0,0.16,0);
  }else if(id==="scarf"){
    addMesh(THREE,g,new THREE.BoxGeometry(0.42,0.06,0.18),cloth,0,0.08,0);
  }else if(id==="lamp"){
    addMesh(THREE,g,new THREE.CylinderGeometry(0.03,0.05,0.28,8),metal,0,0.2,0);
    addMesh(THREE,g,new THREE.SphereGeometry(0.08,10,8),new THREE.MeshStandardMaterial({color:0xfff1c8,emissive:0xffe7a3,emissiveIntensity:0.6}),0,0.36,0);
  }else{
    const car=createHoverCar(THREE,mats,0xd4b85a);
    car.scale.setScalar(0.16);car.position.y=0.05;g.add(car);
  }
  return g;
}

export function createLavaWave(THREE){
  const geo=new THREE.PlaneGeometry(56,36,48,28);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i);
    const wave=Math.sin(z*0.35)*1.4+Math.sin(x*0.22+z*0.1)*0.6;
    const front=Math.max(0, (10-z)/6);
    pos.setY(i, 0.4+wave+front*2.4);
  }
  pos.needsUpdate=true;geo.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({
    color:0xff5a1f,emissive:0xc43800,emissiveIntensity:0.95,roughness:0.42,metalness:0.08
  });
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name="lava-wave";
  mesh.castShadow=false;mesh.receiveShadow=true;
  return mesh;
}

export function createStreetMarkings(THREE,length=90){
  const g=new THREE.Group();
  const paint=new THREE.MeshStandardMaterial({color:0xd8c27a,roughness:0.6,metalness:0,emissive:0x221e10,emissiveIntensity:0.05});
  const dash=new THREE.InstancedMesh(new THREE.BoxGeometry(0.12,0.01,1.6),paint,Math.floor(length/4));
  const dummy=new THREE.Object3D();
  for(let i=0;i<dash.count;i++){
    dummy.position.set(0,0.021,-20+i*4);
    dummy.updateMatrix();
    dash.setMatrixAt(i,dummy.matrix);
  }
  dash.instanceMatrix.needsUpdate=true;
  g.add(dash);
  return g;
}

export function measureSuite(THREE){
  const human=createHuman(THREE,{},{helmet:true});
  const train=createTrain(THREE,{});
  const car=createHoverCar(THREE,{});
  const building=createBuilding(THREE,{},{w:12,d:10,h:20,lit:true});
  const lava=createLavaWave(THREE);
  const track=createTrack(THREE,{},20);
  const goods=SHOP.map(item=>createShopGood(THREE,{},item.id));
  const root=new THREE.Group();
  [human,train,car,building,lava,track,...goods].forEach(o=>root.add(o));
  const metrics={
    unitMeters:METERS.unit,
    triangles:countTriangles(root),
    human:boundingSize(THREE,human),
    train:boundingSize(THREE,train),
    car:boundingSize(THREE,car),
    hoverGap:METERS.hoverGap,
    humanHeight:METERS.humanHeight,
    trainLength:METERS.trainLength,
    carLength:METERS.carLength,
    goods:goods.length,
    cameraNear:0.08,
    cameraFar:400
  };
  return {metrics,root};
}
