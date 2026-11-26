import {
  CROWD_COUNT, CROWD_POSES, EARTH_SKY, OVERLOOK, earthFacingYaw
} from "./escape-earth.mjs";
import {addMesh, poseHuman, countTriangles} from "./escape-earth-models.mjs";

const PATH={minX:-5.2,maxX:-1.2,minZ:-32,maxZ:-18};
const LOD_FAR=28;
const LOD_HIDE=52;
const FAR_DT=0.09;

const CLOTH=[0x2c4a6e,0x6b3a2a,0x3a5a3a,0x5a4668,0x8a5a2a,0x2a4a4a,0x6a4a3a,0x3a3a5a,0x4a3048,0x1f3d5e,0x70543a,0x38504c];
const SKIN=[0xc68642,0xe0ac69,0x8d5524,0xd4a574,0xb07a4a];
const HAIR=[0x1a120c,0x3a2a1c,0x4a3420,0x111111,0x5a3a22,0x2a2420];

function hash(n){return ((n*16807)%2147483647)/2147483647;}

export function inOverlookPath(x,z){
  return x>=PATH.minX&&x<=PATH.maxX&&z>=PATH.minZ&&z<=PATH.maxZ;
}

export function buildCrowdLayout(){
  const kinds=[];
  for(let i=0;i<CROWD_POSES.point;i++)kinds.push(i%5===0?"pointLeft":"point");
  for(let i=0;i<CROWD_POSES.gasp;i++)kinds.push(i%4===0?"gaspOne":"gasp");
  for(let i=0;i<CROWD_POSES.photo;i++)kinds.push("photo");
  for(let i=0;i<CROWD_POSES.hug;i++)kinds.push(i%2===0?"hugA":"hugB");
  if(kinds.length!==CROWD_COUNT)throw new Error("crowd kinds "+kinds.length);

  const slots=[];
  const cx=OVERLOOK.x, cz=OVERLOOK.z;
  const face=earthFacingYaw(cx,cz);
  const radii=[2.6,3.9,5.2,6.4];
  const used=[];
  function ok(x,z){
    if(inOverlookPath(x,z))return false;
    for(const p of used){if(Math.hypot(p.x-x,p.z-z)<0.78)return false;}
    return true;
  }
  let angleTries=0;
  for(let i=0;i<kinds.length;i++){
    if(kinds[i]==="hugA"||kinds[i]==="hugB")continue;
    let placed=false;
    for(let attempt=0;attempt<80&&!placed;attempt++){
      angleTries++;
      const row=radii[(i+attempt)%radii.length];
      const span=1.05+row*0.08;
      const a=face+Math.PI+(-0.95+((i*0.37+attempt*0.11)%1.9))*span/1.2;
      const jitter=0.12*(hash(i*13+attempt)-0.5);
      const x=cx+Math.sin(a)*(row+jitter);
      const z=cz+Math.cos(a)*(row+jitter);
      if(!ok(x,z))continue;
      const yaw=earthFacingYaw(x,z);
      used.push({x,z});
      slots.push({index:slots.length,kind:kinds[i]==="pointLeft"?"point":kinds[i],pointHand:kinds[i]==="pointLeft"?"left":"right",x,z,yaw,pair:-1,scale:0.94+hash(i*9)*0.14,cloth:CLOTH[i%CLOTH.length],skin:SKIN[i%SKIN.length],hair:HAIR[i%HAIR.length],hairStyle:i%3});
      placed=true;
    }
    if(!placed){
      let x=cx-6.4-(i%5)*0.35, z=cz-2+(i%7)*0.45;
      for(let k=0;k<20&&!ok(x,z);k++){x=cx-6.8-(k*0.4);z=cz+((k%6)-3)*0.7;}
      if(inOverlookPath(x,z)){x=PATH.minX-1.2;z=cz+((i%5)-2)*0.8;}
      used.push({x,z});
      slots.push({index:slots.length,kind:kinds[i]==="pointLeft"?"point":kinds[i],pointHand:kinds[i]==="pointLeft"?"left":"right",x,z,yaw:earthFacingYaw(x,z),pair:-1,scale:1,cloth:CLOTH[i%CLOTH.length],skin:SKIN[i%SKIN.length],hair:HAIR[i%HAIR.length],hairStyle:i%3});
    }
  }
  // two hug pairs near the front of the arc, off the walkway
  const pairCenters=[{r:3.1,off:-0.55},{r:3.4,off:0.62}];
  let hugIdx=0;
  for(const pc of pairCenters){
    const midX=cx+Math.sin(face+Math.PI+pc.off)*pc.r;
    const midZ=cz+Math.cos(face+Math.PI+pc.off)*pc.r;
    const sideX=Math.cos(face)*0.22;
    const sideZ=-Math.sin(face)*0.22;
    const pairId=hugIdx;
    for(let k=0;k<2;k++){
      const sign=k===0?-1:1;
      const x=midX+sideX*sign;
      const z=midZ+sideZ*sign;
      const yaw=earthFacingYaw(x,z)+ (k===0?0.9:-0.9);
      const slot={index:slots.length,kind:k===0?"hugA":"hugB",pointHand:"right",x,z,yaw,pair:pairId,scale:0.98+k*0.05,cloth:CLOTH[(8+hugIdx*2+k)%CLOTH.length],skin:SKIN[(2+k)%SKIN.length],hair:HAIR[(1+k)%HAIR.length],hairStyle:k};
      used.push({x,z});
      slots.push(slot);
    }
    hugIdx++;
  }
  if(slots.length!==CROWD_COUNT)throw new Error("layout size "+slots.length);
  return {slots,faceYaw:face,path:PATH,count:slots.length};
}

function sharedBundle(THREE){
  if(sharedBundle._b&&sharedBundle._T===THREE)return sharedBundle._b;
  const g={
    torso:new THREE.BoxGeometry(0.34,0.38,0.22),
    pelvis:new THREE.BoxGeometry(0.32,0.18,0.2),
    uLeg:new THREE.CylinderGeometry(0.055,0.06,0.4,8),
    lLeg:new THREE.CylinderGeometry(0.048,0.05,0.4,8),
    foot:new THREE.BoxGeometry(0.1,0.07,0.22),
    uArm:new THREE.CylinderGeometry(0.042,0.048,0.28,8),
    lArm:new THREE.CylinderGeometry(0.038,0.042,0.26,8),
    hand:new THREE.BoxGeometry(0.07,0.08,0.06),
    head:new THREE.SphereGeometry(0.115,12,10),
    hairShort:new THREE.SphereGeometry(0.12,10,8),
    hairBun:new THREE.SphereGeometry(0.06,8,6),
    hairLong:new THREE.BoxGeometry(0.14,0.28,0.08),
    phone:new THREE.BoxGeometry(0.07,0.13,0.012),
    screen:new THREE.PlaneGeometry(0.055,0.1)
  };
  const clothCache=new Map();
  const skinCache=new Map();
  const hairCache=new Map();
  const phoneMat=new THREE.MeshStandardMaterial({color:0x1a1a1c,roughness:0.35,metalness:0.4});
  const screenMat=new THREE.MeshStandardMaterial({color:0x8ec4e8,emissive:0x3a6a88,emissiveIntensity:0.35,roughness:0.3});
  function cloth(c){if(!clothCache.has(c))clothCache.set(c,new THREE.MeshStandardMaterial({color:c,roughness:0.58,metalness:0.06}));return clothCache.get(c);}
  function skin(c){if(!skinCache.has(c))skinCache.set(c,new THREE.MeshStandardMaterial({color:c,roughness:0.62,metalness:0.02}));return skinCache.get(c);}
  function hair(c){if(!hairCache.has(c))hairCache.set(c,new THREE.MeshStandardMaterial({color:c,roughness:0.7,metalness:0}));return hairCache.get(c);}
  sharedBundle._T=THREE;
  sharedBundle._b={g,cloth,skin,hair,phoneMat,screenMat};
  return sharedBundle._b;
}

function limbFrom(THREE,geo,mat){
  const grp=new THREE.Group();
  const m=new THREE.Mesh(geo,mat);
  m.position.y=-geo.parameters.height/2;
  m.castShadow=true;
  grp.add(m);
  return grp;
}

function createSpectator(THREE,slot){
  const sh=sharedBundle(THREE);
  const cloth=sh.cloth(slot.cloth);
  const skin=sh.skin(slot.skin);
  const hairM=sh.hair(slot.hair);
  const root=new THREE.Group();
  root.name="spectator";
  root.scale.setScalar(slot.scale);
  const hips=new THREE.Group();hips.position.y=0.96;root.add(hips);
  addMesh(THREE,hips,sh.g.pelvis,cloth,0,0,0);
  const leftLeg=limbFrom(THREE,sh.g.uLeg,cloth);leftLeg.position.set(-0.09,0,0);hips.add(leftLeg);
  const leftLower=limbFrom(THREE,sh.g.lLeg,cloth);leftLower.position.y=-0.4;leftLeg.add(leftLower);
  addMesh(THREE,leftLower,sh.g.foot,cloth,0,-0.42,0.04);
  const rightLeg=limbFrom(THREE,sh.g.uLeg,cloth);rightLeg.position.set(0.09,0,0);hips.add(rightLeg);
  const rightLower=limbFrom(THREE,sh.g.lLeg,cloth);rightLower.position.y=-0.4;rightLeg.add(rightLower);
  addMesh(THREE,rightLower,sh.g.foot,cloth,0,-0.42,0.04);
  const spine=new THREE.Group();spine.position.y=0.04;hips.add(spine);
  addMesh(THREE,spine,sh.g.torso,cloth,0,0.2,0);
  const chest=new THREE.Group();chest.position.y=0.32;spine.add(chest);
  const lArm=limbFrom(THREE,sh.g.uArm,cloth);lArm.position.set(-0.22,0.16,0);chest.add(lArm);
  const lFore=limbFrom(THREE,sh.g.lArm,cloth);lFore.position.y=-0.28;lArm.add(lFore);
  addMesh(THREE,lFore,sh.g.hand,skin,0,-0.3,0);
  const rArm=limbFrom(THREE,sh.g.uArm,cloth);rArm.position.set(0.22,0.16,0);chest.add(rArm);
  const rFore=limbFrom(THREE,sh.g.lArm,cloth);rFore.position.y=-0.28;rArm.add(rFore);
  addMesh(THREE,rFore,sh.g.hand,skin,0,-0.3,0);
  const head=new THREE.Group();head.position.set(0,0.5,0);chest.add(head);
  addMesh(THREE,head,sh.g.head,skin,0,0,0);
  if(slot.hairStyle===0)addMesh(THREE,head,sh.g.hairShort,hairM,0,0.04,-0.01);
  else if(slot.hairStyle===1){
    addMesh(THREE,head,sh.g.hairShort,hairM,0,0.04,-0.01);
    addMesh(THREE,head,sh.g.hairBun,hairM,0,0.12,-0.08);
  }else{
    addMesh(THREE,head,sh.g.hairShort,hairM,0,0.04,-0.01);
    addMesh(THREE,head,sh.g.hairLong,hairM,0,-0.08,-0.1);
  }
  const phone=new THREE.Group();
  phone.name="phone";
  const body=new THREE.Mesh(sh.g.phone,sh.phoneMat);
  const screen=new THREE.Mesh(sh.g.screen,sh.screenMat);
  screen.position.z=0.008;
  phone.add(body,screen);
  phone.position.set(0.02,-0.32,0.06);
  phone.rotation.set(-0.2,0,0);
  phone.visible=false;
  rFore.add(phone);
  const data={type:"npc",role:"spectator",online:false,kind:slot.kind,pair:slot.pair,pointHand:slot.pointHand,hips,leftLeg,leftLower,rightLeg,rightLower,spine,chest,lArm,lFore,rArm,rFore,head,phone,height:1.7*slot.scale};
  root.userData=data;
  root.traverse(obj=>{if(obj.isMesh)obj.userData={type:"npc",role:"spectator",online:false,kind:slot.kind};});
  return root;
}

export function createEarthCrowd(THREE,parent,mats){
  const layout=buildCrowdLayout();
  const root=new THREE.Group();
  root.name="earth-watch";
  parent.add(root);
  addMesh(THREE,root,new THREE.CylinderGeometry(8.2,8.2,0.08,24), (mats&&mats.concrete)||new THREE.MeshStandardMaterial({color:0xb9b3ab,roughness:0.9}), OVERLOOK.x,0.02,OVERLOOK.z);
  addMesh(THREE,root,new THREE.BoxGeometry(3.2,0.06,14), (mats&&mats.concrete)||new THREE.MeshStandardMaterial({color:0xcfc8bc,roughness:0.9}), -3.2,0.03,-24);
  const people=[];
  for(const slot of layout.slots){
    const person=createSpectator(THREE,slot);
    person.position.set(slot.x,0,slot.z);
    person.rotation.y=slot.yaw;
    person.userData.slot=slot;
    root.add(person);
    people.push(person);
    poseHuman(person,poseKind(slot),slot.index*0.3);
  }
  let time=0, acc=0;
  function poseKind(slot){return slot.kind==="point"? "point": slot.kind==="gaspOne"?"gaspOne":slot.kind;}
  function setActive(on){root.visible=!!on; if(!on)time=0;}
  function reset(){
    time=0;acc=0;
    people.forEach((p,i)=>{
      const slot=p.userData.slot;
      p.position.set(slot.x,0,slot.z);
      p.rotation.y=slot.yaw;
      p.visible=true;
      poseHuman(p,poseKind(slot),i*0.3);
    });
  }
  function tick(dt,player){
    if(!root.visible)return;
    time+=dt;
    const px=player?.x||0, pz=player?.z||0;
    const near=Math.hypot(px-OVERLOOK.x,pz-OVERLOOK.z)<LOD_FAR;
    if(!near){
      acc+=dt;
      if(acc<FAR_DT)return;
      acc=0;
    }
    for(const p of people){
      const dist=Math.hypot(p.position.x-px,p.position.z-pz);
      if(dist>LOD_HIDE){p.visible=false;continue;}
      p.visible=true;
      if(!near&&dist>LOD_FAR)continue;
      const slot=p.userData.slot;
      poseHuman(p,poseKind(slot),time+slot.index*0.21);
    }
  }
  function metrics(){
    const counts={point:0,gasp:0,photo:0,hug:0};
    for(const p of people){
      const k=p.userData.kind;
      if(k==="point")counts.point++;
      else if(k==="gasp"||k==="gaspOne")counts.gasp++;
      else if(k==="photo")counts.photo++;
      else if(k==="hugA"||k==="hugB")counts.hug++;
    }
    const pairs=new Map();
    people.filter(p=>p.userData.pair>=0).forEach(p=>{
      const arr=pairs.get(p.userData.pair)||[];
      arr.push(p);
      pairs.set(p.userData.pair,arr);
    });
    return {
      count:people.length,
      counts,
      pathHits:people.filter(p=>inOverlookPath(p.position.x,p.position.z)).length,
      onlineFlags:people.filter(p=>p.userData.online).length,
      triangles:countTriangles(root),
      pairs:[...pairs.values()].map(arr=>arr.map(p=>({x:p.position.x,z:p.position.z,kind:p.userData.kind})))
    };
  }
  return {root,people,layout,tick,reset,setActive,metrics};
}

export function crowdCountsFromLayout(layout){
  const counts={point:0,gasp:0,photo:0,hug:0};
  for(const s of layout.slots){
    if(s.kind==="point")counts.point++;
    else if(s.kind==="gasp"||s.kind==="gaspOne")counts.gasp++;
    else if(s.kind==="photo")counts.photo++;
    else if(s.kind==="hugA"||s.kind==="hugB")counts.hug++;
  }
  return counts;
}
