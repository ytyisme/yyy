import {STALLS, STREET, STREET_LAYOUT, stallBox} from "./escape-earth.mjs";
import {addMesh, createHuman, poseHuman, createHoverCar, createBuilding, createLamp, countTriangles} from "./escape-earth-models.mjs";

const WALKER_COUNT=8;
const QUEUE_PER=2;
const LOD_DIST=28;

function warm(THREE,color,intensity=0.55){
  return new THREE.MeshStandardMaterial({
    color, roughness:0.62, metalness:0.05,
    emissive:color, emissiveIntensity:intensity, envMapIntensity:0.35
  });
}

function signCanvas(label,color){
  if(typeof document==="undefined"||typeof document.createElement!=="function")return null;
  const c=document.createElement("canvas");
  c.width=256;c.height=128;
  const ctx=c.getContext&&c.getContext("2d");
  if(!ctx)return null;
  ctx.fillStyle="#3a2a1c";
  ctx.fillRect(0,0,256,128);
  ctx.fillStyle=color||"#f3d7a0";
  ctx.fillRect(8,8,240,112);
  ctx.fillStyle="#2a1c12";
  ctx.font="bold 72px sans-serif";
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  ctx.fillText(label||"",128,64);
  return c;
}

function foodMesh(THREE,kind,mats){
  const g=new THREE.Group();
  g.name="food-"+kind;
  if(kind==="noodles"){
    addMesh(THREE,g,new THREE.CylinderGeometry(0.16,0.16,0.1,12),mats.ceramic,0,0.08,0);
    addMesh(THREE,g,new THREE.TorusGeometry(0.1,0.018,6,10),new THREE.MeshStandardMaterial({color:0xe8c070,roughness:0.55}),0,0.13,0,Math.PI/2);
    addMesh(THREE,g,new THREE.CylinderGeometry(0.02,0.02,0.22,6),mats.wood,0.08,0.2,0,0,0,0.4);
  }else if(kind==="skewer"){
    for(let i=-1;i<=1;i++){
      addMesh(THREE,g,new THREE.CylinderGeometry(0.01,0.01,0.32,5),mats.wood,i*0.07,0.16,0,0.8,0,0);
      addMesh(THREE,g,new THREE.BoxGeometry(0.04,0.04,0.05),new THREE.MeshStandardMaterial({color:0x8a3a22,roughness:0.6}),i*0.07,0.2,0.02);
    }
  }else if(kind==="baozi"){
    const dough=new THREE.MeshStandardMaterial({color:0xf4ead4,roughness:0.8});
    for(let i=0;i<3;i++)addMesh(THREE,g,new THREE.SphereGeometry(0.07,10,8),dough,(i-1)*0.14,0.1,0);
  }else if(kind==="soda"){
    addMesh(THREE,g,new THREE.CylinderGeometry(0.04,0.04,0.16,8),new THREE.MeshStandardMaterial({color:0xc43b2a,metalness:0.3,roughness:0.35}),-0.08,0.12,0);
    addMesh(THREE,g,new THREE.CylinderGeometry(0.04,0.04,0.16,8),new THREE.MeshStandardMaterial({color:0xd97820,metalness:0.2,roughness:0.4}),0.08,0.12,0);
  }else if(kind==="sweet"){
    addMesh(THREE,g,new THREE.CylinderGeometry(0.1,0.1,0.05,12),new THREE.MeshStandardMaterial({color:0xf0d0a8,roughness:0.55}),0,0.08,0);
    addMesh(THREE,g,new THREE.SphereGeometry(0.05,8,6),new THREE.MeshStandardMaterial({color:0xd45a6a,roughness:0.45}),0,0.13,0);
  }else if(kind==="dumpling"){
    const wrap=new THREE.MeshStandardMaterial({color:0xddd4b0,roughness:0.7});
    for(let i=0;i<4;i++)addMesh(THREE,g,new THREE.SphereGeometry(0.045,8,6),wrap,(i%2-0.5)*0.12,0.08,Math.floor(i/2)*0.1-0.05,0.5);
  }else if(kind==="pancake"){
    addMesh(THREE,g,new THREE.CylinderGeometry(0.16,0.16,0.03,12),new THREE.MeshStandardMaterial({color:0xc9953a,roughness:0.7}),0,0.08,0);
  }else{
    addMesh(THREE,g,new THREE.CylinderGeometry(0.06,0.07,0.14,10),new THREE.MeshStandardMaterial({color:0xf2e6c4,roughness:0.45}),0,0.12,0);
  }
  return g;
}

export function createStall(THREE,item,mats,side=1){
  const g=new THREE.Group();
  g.name="stall-"+item.id;
  const wood=mats.wood||new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:0.82,metalness:0});
  const cloth=new THREE.MeshStandardMaterial({color:side>0?0xb85a38:0xc47a3a,roughness:0.7,metalness:0,emissive:0x3a180c,emissiveIntensity:0.12});
  addMesh(THREE,g,new THREE.BoxGeometry(2.4,0.08,2.6),wood,0,0.5,0);
  addMesh(THREE,g,new THREE.BoxGeometry(0.1,1.0,0.1),wood,-1.1,0.04,1.15);
  addMesh(THREE,g,new THREE.BoxGeometry(0.1,1.0,0.1),wood,1.1,0.04,1.15);
  addMesh(THREE,g,new THREE.BoxGeometry(0.1,1.0,0.1),wood,-1.1,0.04,-1.15);
  addMesh(THREE,g,new THREE.BoxGeometry(0.1,1.0,0.1),wood,1.1,0.04,-1.15);
  addMesh(THREE,g,new THREE.BoxGeometry(2.5,0.06,2.7),cloth,0,1.08,0);
  addMesh(THREE,g,new THREE.BoxGeometry(2.5,0.45,0.06),cloth,0,1.28,0);
  const canvas=signCanvas(item.label, side>0?"#f6dcb0":"#f3e0b8");
  const signMat=new THREE.MeshStandardMaterial({color:0xf3d7a0,roughness:0.7,metalness:0,emissive:0x22180c,emissiveIntensity:0.18});
  if(canvas&&THREE.CanvasTexture){
    const tex=new THREE.CanvasTexture(canvas);
    if("SRGBColorSpace" in THREE)tex.colorSpace=THREE.SRGBColorSpace;
    else if("sRGBEncoding" in THREE)tex.encoding=THREE.sRGBEncoding;
    signMat.map=tex;
  }
  const sign=addMesh(THREE,g,new THREE.PlaneGeometry(1.3,0.55),signMat,0,1.55,-0.05);
  if(sign.lookAt)sign.lookAt(0,1.55,-2);
  addMesh(THREE,g,new THREE.BoxGeometry(0.7,0.85,0.08),new THREE.MeshStandardMaterial({color:0xefe6d4,roughness:0.7}),side*0.85,0.95,1.05);
  const food=foodMesh(THREE,item.kind,mats);
  food.position.set(0,0.54,0.35);
  g.add(food);
  if(item.kind==="noodles"||item.kind==="soymilk"||item.kind==="dumpling"){
    addMesh(THREE,g,new THREE.CylinderGeometry(0.18,0.2,0.16,10),mats.metal||wood, -0.55,0.62,0.2);
  }
  if(item.kind==="skewer"||item.kind==="pancake"){
    addMesh(THREE,g,new THREE.BoxGeometry(0.9,0.06,0.5),mats.metal||wood,0.35,0.56,0.15);
  }
  const stool=new THREE.MeshStandardMaterial({color:0x4d3826,roughness:0.8});
  addMesh(THREE,g,new THREE.CylinderGeometry(0.14,0.16,0.42,8),stool, side*0.75,0.21,1.35);
  addMesh(THREE,g,new THREE.BoxGeometry(0.28,0.42,0.28),new THREE.MeshStandardMaterial({color:0x5a5a58,roughness:0.7}), side*1.25,0.21,-0.9);
  const lantern=addMesh(THREE,g,new THREE.SphereGeometry(0.08,8,6),warm(THREE,0xffd19a,0.7),0,1.12,0.7);
  lantern.name="stall-lamp";
  const data={type:"shop",id:item.id,shopId:item.id,kind:item.kind,role:"stall"};
  g.userData=data;
  g.traverse(obj=>{if(obj.isMesh)obj.userData=data;});
  return g;
}

function placeNpc(THREE,kind,color){
  const local={suit:new THREE.MeshStandardMaterial({color,roughness:0.55,metalness:0.06})};
  const h=createHuman(THREE,local,{helmet:false,name:kind});
  const data={type:"npc",role:kind,online:false};
  h.userData={...h.userData,...data};
  h.traverse(obj=>{if(obj.isMesh)obj.userData=data;});
  return h;
}

export function createMoonStreet(THREE,root,mats){
  mats=mats||{};
  if(!mats.wood)mats.wood=new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:0.82,metalness:0});
  if(!mats.ceramic)mats.ceramic=new THREE.MeshStandardMaterial({color:0xe8e0d4,roughness:0.4,metalness:0.05});
  const street=new THREE.Group();
  street.name="snack-street";
  root.add(street);

  addMesh(THREE,street,new THREE.BoxGeometry(8.4,0.08,64),mats.concrete,0,0.04,4);
  const paint=new THREE.MeshStandardMaterial({color:0xd8c9a6,roughness:0.7,metalness:0,emissive:0x2a2214,emissiveIntensity:0.04});
  addMesh(THREE,street,new THREE.BoxGeometry(0.12,0.04,64),paint,-2.05,0.09,4);
  addMesh(THREE,street,new THREE.BoxGeometry(0.12,0.04,64),paint,2.05,0.09,4);

  const stalls=[];
  for(const layout of STREET_LAYOUT){
    const item=STALLS[layout.index];
    const box=stallBox(layout);
    const side=layout.x<0?-1:1;
    const stall=createStall(THREE,item,mats,side);
    stall.position.set(box.x,0,box.z);
    stall.rotation.y=side<0?Math.PI/2:-Math.PI/2;
    street.add(stall);
    stalls.push(stall);
  }

  const shopColors=[0x8a6a4a,0x6d5a48,0x7a6248,0x5c4a3a,0x705444];
  SHOP_FRONT.forEach((front,i)=>{
    const shop=new THREE.Group();
    shop.name="souvenir-"+front.id;
    addMesh(THREE,shop,new THREE.BoxGeometry(4.2,3.2,5.2),new THREE.MeshStandardMaterial({map:mats.wall?.map||null,color:shopColors[i],roughness:0.72}),0,1.6,0);
    addMesh(THREE,shop,new THREE.BoxGeometry(2.2,2.0,0.08),new THREE.MeshStandardMaterial({color:0x88c4e8,roughness:0.15,metalness:0.1,transparent:true,opacity:0.55,emissive:0x223344,emissiveIntensity:0.2}),0,1.5,2.64);
    addMesh(THREE,shop,new THREE.BoxGeometry(1.8,0.5,0.06),warm(THREE,0xf0d9a8,0.35),0,2.85,2.7);
    shop.position.set(front.x,0,front.z);
    const data={type:"shop",id:front.id,shopId:front.id,role:"souvenir"};
    shop.userData=data;
    shop.traverse(obj=>{if(obj.isMesh)obj.userData=data;});
    street.add(shop);
  });

  for(const z of [-18,-6,6,18,28]){
    addMesh(THREE,street,new THREE.CylinderGeometry(0.18,0.2,0.5,8),new THREE.MeshStandardMaterial({color:0x4a4a48,roughness:0.7}), -2.35,0.25,z);
  }

  const vendors=[];
  const queues=[];
  const walkers=[];
  const colors=[0x2c4a6e,0x6b3a2a,0x3a5a3a,0x5a4668,0x8a5a2a,0x2a4a4a,0x6a4a3a,0x3a3a5a];
  STREET_LAYOUT.forEach((layout,i)=>{
    const box=stallBox(layout);
    const facing=layout.x<0?1:-1;
    const vendor=placeNpc(THREE,"vendor",0x4a3224);
    vendor.position.set(box.x+facing*0.2,0,box.z);
    vendor.rotation.y=facing>0?Math.PI/2:-Math.PI/2;
    vendor.userData.stallId=layout.id;
    vendor.userData.online=false;
    street.add(vendor);
    vendors.push(vendor);
    if(i%2===0){
      for(let q=0;q<QUEUE_PER;q++){
        const person=placeNpc(THREE,"customer",colors[(i+q)%colors.length]);
        const qx=box.x-facing*(1.6+q*0.55);
        const clampedX=facing<0?Math.min(qx,-2.2):Math.max(qx,2.2);
        person.position.set(clampedX,0,box.z+(q?0.2:-0.15));
        person.rotation.y=facing>0?-Math.PI/2:Math.PI/2;
        person.userData.phase=(i+q)*0.9;
        person.userData.stallId=layout.id;
        person.userData.online=false;
        street.add(person);
        queues.push(person);
      }
    }
  });

  for(let i=0;i<WALKER_COUNT;i++){
    const w=placeNpc(THREE,"walker",colors[i%colors.length]);
    const path=i%2===0?-1.15:1.15;
    w.userData.pathX=path;
    w.userData.t=i/WALKER_COUNT;
    w.userData.dir=i%2===0?1:-1;
    w.position.set(path,0,-18+i*5);
    street.add(w);
    walkers.push(w);
  }

  const steams=[];
  for(const stall of stalls){
    const kind=stall.userData.kind;
    if(kind==="noodles"||kind==="soymilk"||kind==="dumpling"){
      const steam=new THREE.Group();
      steam.name="steam";
      for(let s=0;s<3;s++){
        const puff=addMesh(THREE,steam,new THREE.SphereGeometry(0.07,6,5),new THREE.MeshStandardMaterial({color:0xf4f0e8,transparent:true,opacity:0.28,roughness:1,metalness:0}), (s-1)*0.05,0.2+s*0.12,0);
        puff.userData.base=s;
      }
      steam.position.copy(stall.position);
      steam.position.y=1.05;
      street.add(steam);
      steams.push(steam);
    }
  }

  let time=0;
  function reset(){
    time=0;
    walkers.forEach((w,i)=>{w.userData.t=i/WALKER_COUNT;});
    street.visible=true;
  }
  function setActive(on){
    street.visible=!!on;
    if(!on)time=0;
  }
  function tick(dt,player){
    if(!street.visible)return;
    time+=dt;
    const px=player?.x||0, pz=player?.z||0;
    walkers.forEach(w=>{
      const far=Math.hypot((w.position.x-px),(w.position.z-pz))>LOD_DIST;
      if(far){w.visible=false;return;}
      w.visible=true;
      w.userData.t=(w.userData.t+dt*0.045*w.userData.dir+1)%1;
      const z=-20+w.userData.t*50;
      w.position.set(w.userData.pathX,0,z);
      w.rotation.y=w.userData.dir>0?0:Math.PI;
      poseHuman(w,"walk",time*1.6+w.userData.t);
    });
    queues.forEach(p=>{
      const far=Math.hypot((p.position.x-px),(p.position.z-pz))>LOD_DIST;
      if(far){p.visible=false;return;}
      p.visible=true;
      const bob=Math.sin(time*1.4+p.userData.phase)*0.015;
      p.position.y=bob;
      poseHuman(p,Math.sin(time*0.6+p.userData.phase)>0.75?"wave":"stand",time);
    });
    vendors.forEach((v,i)=>{
      const far=Math.hypot((v.position.x-px),(v.position.z-pz))>LOD_DIST;
      if(far){v.visible=false;return;}
      v.visible=true;
      poseHuman(v,Math.sin(time*0.7+i)>0.65?"wave":"stand",time);
    });
    steams.forEach(st=>{
      st.children.forEach((puff,i)=>{
        const u=(time*0.35+i*0.28)%1;
        puff.position.y=0.15+u*0.55;
        puff.scale.setScalar(0.7+u);
        if(puff.material)puff.material.opacity=0.28*(1-u);
      });
    });
  }
  function metrics(){
    return {
      stalls:stalls.length,
      vendors:vendors.length,
      customers:queues.length,
      walkers:walkers.length,
      triangles:countTriangles(street)
    };
  }
  return {root:street,tick,reset,setActive,metrics,stalls,vendors,queues,walkers};
}

const SHOP_FRONT=[
  {id:"badge",x:-11,z:-8},
  {id:"tea",x:-11,z:4},
  {id:"scarf",x:-11,z:16},
  {id:"lamp",x:11,z:-2},
  {id:"model",x:11,z:10}
];

export function carOnRoad(x,z){
  return x>=STREET.carLaneMinX&&x<=STREET.carLaneMaxX;
}

export function queueInLane(streetApi){
  return (streetApi?.queues||[]).some(p=>p.position.x>STREET.laneMinX&&p.position.x<STREET.laneMaxX);
}
