import {AREA, PHASE, STREET, SKY_EVENT, voyageBody} from "./escape-earth.mjs";
import {createMoonStreet} from "./escape-earth-street.mjs";
import {createEarthCrowd} from "./escape-earth-crowd.mjs";
import {applyWalkCamera, fitCameraForEscape} from "./escape-earth-camera.mjs";
import {paintCloudLayer} from "./escape-earth-assets.mjs";
import {
  METERS, pbr, addMesh, countTriangles,
  createHuman, poseHuman, createTrack, createTrain, createHoverCar,
  createBuilding, createLamp, createShopStall, createLavaWave, createStreetMarkings
} from "./escape-earth-models.mjs";

export {paintCloudLayer};
export function paintEarth(ctx,s){
  ctx.fillStyle="#0d3a7a";
  ctx.fillRect(0,0,s,s);
  const g=ctx.createLinearGradient?ctx.createLinearGradient(0,0,0,s):null;
  if(g&&typeof g.addColorStop==="function"){
    g.addColorStop(0,"#8ec7ff");g.addColorStop(0.12,"#1a4f9c");g.addColorStop(0.5,"#0d3a7a");
    g.addColorStop(0.88,"#1a4f9c");g.addColorStop(1,"#d9e7ff");
    ctx.fillStyle=g;ctx.fillRect(0,0,s,s);
  }
  const blob=(cx,cy,rx,ry,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(cx*s,cy*s,rx*s,ry*s,0,0,Math.PI*2);ctx.fill();};
  const land="#2f6b32", dry="#c2a36b", ice="#f3f7ff";
  blob(0.22,0.32,0.16,0.10,land);blob(0.18,0.28,0.07,0.06,dry);
  blob(0.28,0.62,0.08,0.14,land);blob(0.52,0.36,0.10,0.07,land);
  blob(0.52,0.52,0.09,0.16,land);blob(0.55,0.48,0.05,0.08,dry);
  blob(0.70,0.34,0.20,0.12,land);blob(0.78,0.38,0.10,0.08,dry);
  blob(0.82,0.68,0.07,0.05,land);blob(0.50,0.06,0.30,0.06,ice);blob(0.50,0.95,0.40,0.06,ice);
  ctx.globalAlpha=0.32;ctx.fillStyle="#f6fbff";
  for(let i=0;i<18;i++)blob(((i*73)%100)/100,0.15+((i*47)%70)/100,0.08+((i*13)%8)/100,0.025,ctx.fillStyle);
  ctx.globalAlpha=1;
}
export function paintMoon(ctx,s){
  ctx.fillStyle="#b9b6ae";ctx.fillRect(0,0,s,s);
  for(let i=0;i<40;i++){
    const x=((i*97)%s), y=((i*53)%s), r=4+(i*7)%18;
    ctx.fillStyle=i%3?"#9b9890":"#d4d1c8";
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
}
export function paintAsphalt(ctx,s){
  ctx.fillStyle="#2a2d33";ctx.fillRect(0,0,s,s);
}

function fallbackCanvas(THREE,paint,size,repeat=1){
  const c=typeof document!=="undefined"?document.createElement("canvas"):{width:size,height:size,getContext:()=>null};
  c.width=size;c.height=size;
  const ctx=c.getContext&&c.getContext("2d");
  if(ctx)paint(ctx,size);
  const tex=new THREE.CanvasTexture(c);
  if("SRGBColorSpace" in THREE)tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.repeat.set(repeat,repeat);
  tex.needsUpdate=true;
  return tex;
}

function setupRenderer(THREE,canvas){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
  const cap=typeof window!=="undefined"?Math.min(1.75,window.devicePixelRatio||1):1;
  renderer.setPixelRatio(cap);
  renderer.shadowMap.enabled=true;
  if(THREE.PCFSoftShadowMap)renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  if("SRGBColorSpace" in THREE)renderer.outputColorSpace=THREE.SRGBColorSpace;
  if("ACESFilmicToneMapping" in THREE){
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=0.92;
  }
  return renderer;
}

export function makeLavaMap(THREE){
  if(typeof document==="undefined"||typeof document.createElement!=="function"||!THREE.CanvasTexture)return null;
  const c=document.createElement("canvas");
  c.width=256;c.height=256;
  const ctx=c.getContext&&c.getContext("2d");
  if(!ctx)return null;
  ctx.fillStyle="#3a1208";ctx.fillRect(0,0,256,256);
  for(let i=0;i<90;i++){
    const r=140+((i*37)%100), g=30+((i*19)%70);
    ctx.fillStyle="rgb("+r+","+g+",18)";
    ctx.beginPath();
    if(ctx.ellipse)ctx.ellipse((i*73)%256,(i*41)%256,12+(i%30),8+(i%18),(i%10)*0.3,0,6.28);
    else ctx.arc((i*73)%256,(i*41)%256,16,0,6.28);
    ctx.fill();
  }
  ctx.strokeStyle="#1a0703";ctx.lineWidth=2;
  for(let i=0;i<16;i++){
    ctx.beginPath();
    ctx.moveTo((i*51)%256,(i*91)%256);
    ctx.lineTo((i*19+80)%256,(i*67+40)%256);
    ctx.stroke();
  }
  const tex=new THREE.CanvasTexture(c);
  if("SRGBColorSpace" in THREE)tex.colorSpace=THREE.SRGBColorSpace;
  else if("sRGBEncoding" in THREE)tex.encoding=THREE.sRGBEncoding;
  return tex;
}

export function createEscapeEarthView(THREE,canvas,textures={}){
  const maps=textures.maps||textures||{};
  const renderer=setupRenderer(THREE,canvas);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x0b1220);
  scene.fog=new THREE.Fog(0x0b1220,36,140);
  const camera=new THREE.PerspectiveCamera(62,1,0.08,400);
  const earthRoot=new THREE.Group();earthRoot.name="earth-city";scene.add(earthRoot);
  const voyageRoot=new THREE.Group();voyageRoot.name="voyage";scene.add(voyageRoot);
  const moonRoot=new THREE.Group();moonRoot.name="moon-city";scene.add(moonRoot);
  const fxRoot=new THREE.Group();fxRoot.name="fx";scene.add(fxRoot);
  const peerRoot=new THREE.Group();peerRoot.name="peers";scene.add(peerRoot);

  const hemi=new THREE.HemisphereLight(0xb7c8e6,0x2a1d14,0.45);scene.add(hemi);
  const moonLight=new THREE.DirectionalLight(0xd7e6ff,1.05);
  moonLight.position.set(-18,28,16);moonLight.castShadow=true;
  moonLight.shadow.mapSize.set(1024,1024);
  moonLight.shadow.camera.near=2;moonLight.shadow.camera.far=80;
  moonLight.shadow.camera.left=-30;moonLight.shadow.camera.right=30;
  moonLight.shadow.camera.top=30;moonLight.shadow.camera.bottom=-30;
  scene.add(moonLight);
  const fill=new THREE.DirectionalLight(0xffd9b0,0.18);fill.position.set(12,8,-10);scene.add(fill);

  let envMap=null;
  if(maps.env&&THREE.PMREMGenerator){
    const pmrem=new THREE.PMREMGenerator(renderer);
    envMap=pmrem.fromEquirectangular(maps.env).texture;
    pmrem.dispose();
    scene.environment=envMap;
  }

  const earthTex=maps.earth||fallbackCanvas(THREE,paintEarth,512,1);
  const moonTex=maps.moon||fallbackCanvas(THREE,paintMoon,512,1);
  const asphalt=maps.asphalt||{};
  const concrete=maps.concrete||{};
  const wall=maps.wall||{};
  const brick=maps.brick||{};
  const metal=maps.metal||{};
  const mats={
    asphalt:pbr(THREE,asphalt,{color:0x9a9a9a,roughness:1,metalness:0.04,envMapIntensity:0.35}),
    concrete:pbr(THREE,concrete,{color:0xcfcfcf,roughness:1,metalness:0.04}),
    wall:pbr(THREE,wall,{color:0xd0cfc9,roughness:1,metalness:0.05}),
    brick:pbr(THREE,brick,{color:0xc9b3a1,roughness:1,metalness:0.03}),
    metal:pbr(THREE,metal,{color:0xd5d8dc,roughness:1,metalness:0.72,envMapIntensity:1}),
    dark:new THREE.MeshStandardMaterial({color:0x2a3340,metalness:0.45,roughness:0.38}),
    glass:new THREE.MeshPhysicalMaterial({color:0x9ec7e6,metalness:0.15,roughness:0.08,transparent:true,opacity:0.4,envMapIntensity:1.1}),
    floor:pbr(THREE,concrete,{color:0xb9b3ab,roughness:1}),
    sleeper:new THREE.MeshStandardMaterial({color:0x4a3424,roughness:0.86,metalness:0.04}),
    skin:new THREE.MeshStandardMaterial({color:0xc68642,roughness:0.55,metalness:0.02}),
    suit:pbr(THREE,metal,{color:0xe8edf2,metalness:0.18,roughness:0.48,envMapIntensity:0.7}),
    visor:new THREE.MeshPhysicalMaterial({color:0x16324d,metalness:0.85,roughness:0.08,transparent:true,opacity:0.72,envMapIntensity:1.2}),
    wood:new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:0.82,metalness:0}),
    ceramic:new THREE.MeshStandardMaterial({color:0xe8e0d4,roughness:0.4,metalness:0.05})
  };

  const ground=addMesh(THREE,earthRoot,new THREE.PlaneGeometry(90,110),mats.asphalt,0,0,20,-Math.PI/2,0,0);
  ground.receiveShadow=true;
  addMesh(THREE,earthRoot,new THREE.BoxGeometry(METERS.sidewalkWidth,0.12,110),mats.concrete,-6.0,0.06,20);
  addMesh(THREE,earthRoot,new THREE.BoxGeometry(METERS.sidewalkWidth,0.12,110),mats.concrete,6.0,0.06,20);
  addMesh(THREE,earthRoot,new THREE.BoxGeometry(0.18,0.22,110),mats.concrete,-4.3,0.11,20);
  addMesh(THREE,earthRoot,new THREE.BoxGeometry(0.18,0.22,110),mats.concrete,4.3,0.11,20);
  earthRoot.add(createStreetMarkings(THREE,100));

  const cityPlan=[
    {x:-11,z:-2,w:9,d:10,h:16,brick:true},{x:-13,z:10,w:11,d:9,h:24,brick:false},
    {x:-12,z:22,w:10,d:11,h:18,brick:true},{x:-14,z:34,w:12,d:10,h:28,brick:false},
    {x:11,z:-4,w:10,d:9,h:20,brick:false},{x:13,z:8,w:9,d:10,h:15,brick:true},
    {x:12,z:20,w:11,d:9,h:26,brick:false},{x:14,z:33,w:10,d:11,h:19,brick:true}
  ];
  for(const b of cityPlan){
    const building=createBuilding(THREE,mats,{...b,lit:true});
    building.position.set(b.x,0,b.z);
    earthRoot.add(building);
  }
  for(let i=0;i<8;i++){
    const lamp=createLamp(THREE,mats);
    lamp.position.set(i%2?-4.6:4.6,0,-4+i*6.5);
    earthRoot.add(lamp);
  }
  const streetGlow=new THREE.PointLight(0xffe1b0,0.55,18,1.6);
  streetGlow.position.set(-4.2,4.2,8);earthRoot.add(streetGlow);

  const skyMoon=new THREE.Mesh(new THREE.SphereGeometry(3.6,32,24),new THREE.MeshStandardMaterial({
    map:moonTex,roughness:1,metalness:0,bumpMap:maps.moonBump||null,bumpScale:maps.moonBump?0.08:0,envMapIntensity:0.15
  }));
  skyMoon.position.set(6,26,72);skyMoon.name="sky-moon";earthRoot.add(skyMoon);

  const track=createTrack(THREE,mats,42);
  track.position.set(0,0.02,8);
  track.scale.set(1,1,0.001);
  earthRoot.add(track);

  const train=createTrain(THREE,mats);
  train.position.set(0,0,48);
  train.visible=false;
  earthRoot.add(train);
  const door=train.userData.door;

  // Train invite is a cabin broadcast; no astronaut character is shown.

  const lava=createLavaWave(THREE);
  lava.position.set(0,-8,40);lava.visible=false;fxRoot.add(lava);

  // voyage cabin
  addMesh(THREE,voyageRoot,new THREE.BoxGeometry(3.4,2.5,6.2),mats.dark,0,1.2,0.4);
  addMesh(THREE,voyageRoot,new THREE.BoxGeometry(3.0,0.08,5.6),mats.floor,0,0.18,0.2);
  const win=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.15),mats.glass);
  win.position.set(0,1.55,-2.68);voyageRoot.add(win);
  addMesh(THREE,voyageRoot,new THREE.BoxGeometry(0.5,0.5,0.5),mats.suit,-0.85,0.55,0.8);
  addMesh(THREE,voyageRoot,new THREE.BoxGeometry(0.5,0.5,0.5),mats.suit,0.85,0.55,0.8);
  const stars=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:0xffffff,size:0.07}));
  const starPos=new Float32Array(1800);
  for(let i=0;i<600;i++){
    starPos[i*3]=(Math.random()-0.5)*90;
    starPos[i*3+1]=(Math.random()-0.5)*55;
    starPos[i*3+2]=-16-Math.random()*90;
  }
  stars.geometry.setAttribute("position",new THREE.BufferAttribute(starPos,3));
  voyageRoot.add(stars);
  const earthOrb=new THREE.Mesh(new THREE.SphereGeometry(1,64,48),new THREE.MeshStandardMaterial({
    map:earthTex,roughness:0.86,metalness:0.04,envMapIntensity:0.35
  }));
  earthOrb.name="earth-orb";voyageRoot.add(earthOrb);
  const atmo=new THREE.Mesh(new THREE.SphereGeometry(1.04,32,24),new THREE.MeshBasicMaterial({
    color:0x7eb6ff,transparent:true,opacity:0.16,side:THREE.BackSide,depthWrite:false
  }));
  earthOrb.add(atmo);
  const clouds=new THREE.Mesh(new THREE.SphereGeometry(1.015,32,24),new THREE.MeshStandardMaterial({
    map:fallbackCanvas(THREE,paintCloudLayer,512,1),transparent:true,opacity:0.45,roughness:1,metalness:0,depthWrite:false
  }));
  earthOrb.add(clouds);
  const moonOrb=new THREE.Mesh(new THREE.SphereGeometry(1,64,48),new THREE.MeshStandardMaterial({
    map:moonTex,roughness:1,metalness:0,bumpMap:maps.moonBump||null,bumpScale:maps.moonBump?0.12:0
  }));
  moonOrb.name="moon-orb";voyageRoot.add(moonOrb);
  function applyVoyageBodies(u){
    const moon=voyageBody(u,"moon");
    const earth=voyageBody(u,"earth");
    moonOrb.position.set(moon.x,moon.y,moon.z);
    moonOrb.scale.setScalar(moon.radius);
    earthOrb.position.set(earth.x,earth.y,earth.z);
    earthOrb.scale.setScalar(earth.radius);
    earthOrb.rotation.y=u*0.6;
    clouds.rotation.y=u*0.25;
    return {moon,earth};
  }
  applyVoyageBodies(0);
  voyageRoot.visible=false;

  const groundSize=STREET.groundSize;
  const groundMap=moonTex.clone?moonTex.clone():moonTex;
  if(groundMap!==moonTex){
    groundMap.wrapS=THREE.RepeatWrapping;
    groundMap.wrapT=THREE.RepeatWrapping;
    groundMap.repeat.set(24,24);
    if(groundMap.needsUpdate!=null)groundMap.needsUpdate=true;
  }
  const bumpMap=maps.moonBump&&maps.moonBump.clone?maps.moonBump.clone():(maps.moonBump||null);
  if(bumpMap&&bumpMap!==maps.moonBump){
    bumpMap.wrapS=THREE.RepeatWrapping;
    bumpMap.wrapT=THREE.RepeatWrapping;
    bumpMap.repeat.set(24,24);
    if(bumpMap.needsUpdate!=null)bumpMap.needsUpdate=true;
  }
  const moonGround=addMesh(THREE,moonRoot,new THREE.PlaneGeometry(groundSize,groundSize,8,8),new THREE.MeshStandardMaterial({
    map:groundMap!==moonTex?groundMap:null,color:0xc5c1b6,roughness:0.95,bumpMap,bumpScale:bumpMap?0.22:0
  }),0,0,0,-Math.PI/2);
  moonGround.name="moon-ground";
  moonGround.receiveShadow=true;
  addMesh(THREE,moonRoot,new THREE.BoxGeometry(9,0.08,90),mats.asphalt,14.5,0.03,8);
  addMesh(THREE,moonRoot,new THREE.BoxGeometry(0.18,0.04,90),new THREE.MeshStandardMaterial({color:0xd8c27a,roughness:0.6}),14.5,0.08,8);
  addMesh(THREE,moonRoot,new THREE.BoxGeometry(3.2,0.1,90),mats.concrete,10.2,0.05,8);
  addMesh(THREE,moonRoot,new THREE.BoxGeometry(3.2,0.1,90),mats.concrete,18.8,0.05,8);
  const moonPlan=[
    {x:-18,z:-8,w:8,d:10,h:16,brick:false},{x:-19,z:8,w:9,d:10,h:22,brick:false},
    {x:-18,z:24,w:8,d:9,h:18,brick:false},{x:-22,z:40,w:10,d:11,h:26,brick:false},
    {x:22,z:-6,w:8,d:9,h:17,brick:false},{x:23,z:12,w:9,d:10,h:21,brick:false},
    {x:22,z:28,w:8,d:9,h:19,brick:false},{x:24,z:44,w:10,d:11,h:28,brick:false},
    {x:-12,z:46,w:10,d:10,h:24,brick:false},{x:8,z:48,w:11,d:9,h:20,brick:false},
    {x:-28,z:-24,w:9,d:10,h:18,brick:false},{x:28,z:-22,w:9,d:10,h:16,brick:false}
  ];
  for(const b of moonPlan){
    const building=createBuilding(THREE,mats,{...b,lit:true});
    building.position.set(b.x,0,b.z);
    moonRoot.add(building);
  }
  const skyline=[
    {x:-42,z:18,w:14,d:12,h:36},{x:-48,z:-16,w:12,d:14,h:28},{x:-40,z:52,w:13,d:12,h:32},
    {x:42,z:10,w:14,d:12,h:34},{x:46,z:40,w:12,d:13,h:30},{x:40,z:-30,w:13,d:12,h:26},
    {x:-8,z:70,w:16,d:12,h:38},{x:18,z:68,w:14,d:12,h:30},{x:-24,z:-48,w:14,d:12,h:24}
  ];
  for(const b of skyline){
    const building=createBuilding(THREE,mats,{...b,brick:false,lit:true});
    building.position.set(b.x,0,b.z);
    building.userData.role="skyline";
    moonRoot.add(building);
  }
  const rail=new THREE.MeshStandardMaterial({color:0x8a8378,metalness:0.35,roughness:0.55});
  const limit=36;
  for(const [x,z,w,d] of [[0,limit,limit*2,0.4],[0,-limit,limit*2,0.4],[limit,0,0.4,limit*2],[-limit,0,0.4,limit*2]]){
    addMesh(THREE,moonRoot,new THREE.BoxGeometry(w,0.7,d),rail,x,0.35,z);
  }
  for(let i=0;i<10;i++){
    const lamp=createLamp(THREE,mats);
    lamp.position.set(i%2?-2.4:2.4,0,-20+i*6);
    moonRoot.add(lamp);
  }
  for(let i=0;i<8;i++){
    const lamp=createLamp(THREE,mats);
    lamp.position.set(i%2?11.2:17.8,0,-18+i*8);
    moonRoot.add(lamp);
  }
  const streetWarm=new THREE.PointLight(0xffd7a8,0.7,22,1.6);
  streetWarm.position.set(0,4.2,0);moonRoot.add(streetWarm);
  const streetWarm2=new THREE.PointLight(0xffd7a8,0.45,18,1.6);
  streetWarm2.position.set(0,4.0,16);moonRoot.add(streetWarm2);
  const skyEarth=new THREE.Mesh(new THREE.SphereGeometry(7,48,32),new THREE.MeshStandardMaterial({
    map:earthTex,roughness:0.86,metalness:0.04,envMapIntensity:0.4
  }));
  skyEarth.name="sky-earth";
  skyEarth.position.set(-40,48,-80);
  moonRoot.add(skyEarth);
  const skyAtmo=new THREE.Mesh(new THREE.SphereGeometry(7.3,24,16),new THREE.MeshBasicMaterial({
    color:0x7eb6ff,transparent:true,opacity:0.16,side:THREE.BackSide,depthWrite:false
  }));
  skyEarth.add(skyAtmo);
  const lavaMap=makeLavaMap(THREE);
  const skyLava=new THREE.Mesh(new THREE.SphereGeometry(7.05,48,32),new THREE.MeshStandardMaterial({
    map:lavaMap,color:0xff6a22,roughness:0.7,metalness:0.08,emissive:0x4a1408,emissiveIntensity:0.4,
    transparent:true,opacity:0,depthWrite:false
  }));
  skyLava.name="sky-earth-lava";
  skyLava.position.copy(skyEarth.position);
  skyLava.visible=false;
  moonRoot.add(skyLava);
  const debris=new THREE.Group();debris.name="earth-debris";debris.visible=false;moonRoot.add(debris);
  const chunkGeo=new THREE.BoxGeometry(0.9,0.7,0.6);
  const chunkMat=new THREE.MeshStandardMaterial({color:0x6a2a16,roughness:0.8,emissive:0x3a1208,emissiveIntensity:0.35});
  const chunks=[];
  for(let i=0;i<28;i++){
    const c=new THREE.Mesh(chunkGeo,chunkMat);
    c.userData.seed=i;
    debris.add(c);
    chunks.push(c);
  }
  const shock=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({
    color:0xffc58a,transparent:true,opacity:0,side:THREE.BackSide,depthWrite:false
  }));
  shock.name="earth-shock";
  shock.position.copy(skyEarth.position);
  shock.visible=false;
  moonRoot.add(shock);
  const dustGeo=new THREE.BufferGeometry();
  const dustPos=new Float32Array(600);
  for(let i=0;i<200;i++){
    dustPos[i*3]=-40+(Math.random()-0.5)*6;
    dustPos[i*3+1]=48+(Math.random()-0.5)*6;
    dustPos[i*3+2]=-80+(Math.random()-0.5)*6;
  }
  dustGeo.setAttribute("position",new THREE.BufferAttribute(dustPos,3));
  const stardust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xffd1a0,size:0.35,transparent:true,opacity:0,depthWrite:false}));
  stardust.name="earth-stardust";
  stardust.visible=false;
  moonRoot.add(stardust);
  let flash=0, flashArmed=false, earthBroken=false;
  const streetLife=createMoonStreet(THREE,moonRoot,mats);
  const earthCrowd=createEarthCrowd(THREE,moonRoot,mats);
  earthCrowd.setActive(false);
  const shops=streetLife.root;
  shops.name="shops";
  const cars=[];
  const carColors=[0x3a7bd4,0xe8eef4,0xc23b2a,0x2f2f33,0xd4b85a];
  for(let i=0;i<5;i++){
    const car=createHoverCar(THREE,mats,carColors[i]);
    car.userData.offset=i*1.25;
    car.userData.lane=STREET.carLaneX+(i%2?-1.15:1.15);
    moonRoot.add(car);
    cars.push(car);
  }
  moonRoot.visible=false;

  const peers=new Map();
  const ray=new THREE.Raycaster();
  const mouse=new THREE.Vector2();
  let width=390,height=844,shake=0,clock=0,selfId=null,lastPhase=PHASE.city,baseExposure=0.92;

  function resetSkyEarth(){
    earthBroken=false;flash=0;flashArmed=false;
    skyEarth.visible=true;skyEarth.scale.set(1,1,1);
    skyLava.visible=false;if(skyLava.material)skyLava.material.opacity=0;
    shock.visible=false;if(shock.material)shock.material.opacity=0;shock.scale.set(1,1,1);
    stardust.visible=false;if(stardust.material)stardust.material.opacity=0;
    debris.visible=false;
    chunks.forEach((c,i)=>{c.position.set(-40,48,-80);c.scale.set(1,1,1);c.visible=false;});
    if("ACESFilmicToneMapping" in THREE)renderer.toneMappingExposure=baseExposure;
  }

  function applySkyEarth(snap){
    const ev=snap&&snap.skyEvent||SKY_EVENT.idle;
    const u=snap&&snap.skyEventT||0;
    if(ev===SKY_EVENT.idle||!snap||snap.area!==AREA.moon){
      if(ev===SKY_EVENT.idle)resetSkyEarth();
      return;
    }
    if(ev===SKY_EVENT.watch){
      earthBroken=false;
      skyEarth.visible=true;
      skyLava.visible=true;
      if(skyLava.material)skyLava.material.opacity=0;
      shock.visible=false;
      debris.visible=false;
      stardust.visible=false;
    }else if(ev===SKY_EVENT.lava){
      const cov=Math.min(1,u/3.6);
      skyEarth.visible=true;
      skyLava.visible=true;
      if(skyLava.material)skyLava.material.opacity=0.15+cov*0.85;
      if(skyEarth.material)skyEarth.material.emissiveIntensity=cov*0.25;
    }else if(ev===SKY_EVENT.explode||ev===SKY_EVENT.done){
      const boom=ev===SKY_EVENT.explode?Math.min(1,u/1.8):1;
      if(!flashArmed&&ev===SKY_EVENT.explode){flash=0.42;flashArmed=true;}
      skyEarth.visible=false;
      skyLava.visible=false;
      earthBroken=true;
      debris.visible=true;
      shock.visible=true;
      stardust.visible=true;
      const sx=skyEarth.position.x, sy=skyEarth.position.y, sz=skyEarth.position.z;
      chunks.forEach((c,i)=>{
        c.visible=true;
        const seed=c.userData.seed;
        const th=(seed*2.1)%6.28, ph=(seed*0.7)%3.14;
        const r=7+boom*18+(seed%5);
        c.position.set(sx+Math.sin(ph)*Math.cos(th)*r, sy+Math.cos(ph)*r*0.7, sz+Math.sin(ph)*Math.sin(th)*r);
        c.rotation.set(boom*1.3+seed, boom*2+seed*0.3, seed);
        c.scale.setScalar(Math.max(0.15,1-boom*0.65));
      });
      shock.position.set(sx,sy,sz);
      shock.scale.setScalar(1+boom*14);
      if(shock.material)shock.material.opacity=ev===SKY_EVENT.done?0.04:0.45*(1-boom);
      if(stardust.material)stardust.material.opacity=ev===SKY_EVENT.done?0.7:Math.min(0.85,boom+0.2);
    }
  }

  function setArea(area){
    earthRoot.visible=area===AREA.earth;
    voyageRoot.visible=area===AREA.voyage;
    moonRoot.visible=area===AREA.moon;
    const bg=area===AREA.voyage?0x03060c:area===AREA.moon?0x16181d:0x0b1220;
    scene.background=new THREE.Color(bg);
    scene.fog.color.set(scene.background);
    scene.fog.near=area===AREA.voyage?50:(area===AREA.moon?70:36);
    scene.fog.far=area===AREA.voyage?220:(area===AREA.moon?280:140);
    hemi.intensity=area===AREA.voyage?0.12:(area===AREA.moon?0.38:0.45);
    if("ACESFilmicToneMapping" in THREE)renderer.toneMappingExposure=area===AREA.voyage?0.82:0.92;
    if(area!==AREA.moon){streetLife.setActive(false);earthCrowd.setActive(false);}
    else {streetLife.setActive(true);earthCrowd.setActive(true);}
  }

  function sync(snap,net={}){
    if(!snap)return;
    lastPhase=snap.phase||lastPhase;
    setArea(snap.area||AREA.earth);
    if(camera.far<500&&(snap.area===AREA.moon||snap.area===AREA.voyage)){
      fitCameraForEscape(camera,width,height,snap.phase);
    }
    selfId=net.selfId||selfId;
    const night=snap.phase===PHASE.night?Math.min(1,snap.phaseT/4):(snap.phase===PHASE.city?Math.min(1,snap.phaseT/1.6)*0.15:1);
    if(snap.area===AREA.earth){
      hemi.intensity=0.62-night*0.22;
      moonLight.intensity=0.4+night*0.7;
      scene.background=new THREE.Color().setHSL(0.62,0.42,0.20-night*0.12);
    }
    const tp=Math.max(0.001,snap.trackProgress||0);
    track.scale.set(1,1,Math.max(0.001,tp));
    track.position.set(0,0.02,8);
    const showTrain=snap.phase===PHASE.train||snap.phase===PHASE.invite||snap.phase===PHASE.board||snap.phase===PHASE.refuse||snap.phase===PHASE.quake||snap.phase===PHASE.lava;
    train.visible=!!showTrain || (snap.trainProgress||0)>0;
    const arrive=snap.trainProgress||0;
    if(snap.phase===PHASE.train||(snap.phase===PHASE.invite&&arrive)){
      train.position.set(0,0,48-arrive*36);
    }
    if(snap.phase===PHASE.invite||snap.phase===PHASE.board){
      train.position.set(0,0,12);
      door.rotation.y=snap.phase===PHASE.invite?-1.45:(snap.phase===PHASE.board?-0.2:0);
    }else if(snap.phase===PHASE.refuse){
      train.visible=true;
      door.rotation.y=Math.max(-1.45,-1.45+snap.refuseProgress*1.45);
      train.position.set(0,0,12+Math.max(0,snap.refuseProgress-0.85)*80);
    }else{
      if(snap.phase!==PHASE.train)door.rotation.y=0;
    }
    if(snap.phase===PHASE.voyage){
      applyVoyageBodies(snap.voyageProgress||0);
    }
    if(snap.phase===PHASE.moon){
      streetLife.setActive(true);
      earthCrowd.setActive(true);
    }else{
      if(streetLife.root.visible)streetLife.reset();
      streetLife.setActive(false);
      earthCrowd.setActive(false);
      if(snap.phase===PHASE.city||snap.phase===PHASE.intro||snap.status==="intro"){
        earthCrowd.reset();
        resetSkyEarth();
      }
    }
    applySkyEarth(snap);
    lava.visible=snap.phase===PHASE.lava||(snap.phase===PHASE.quake&&snap.phaseT>1.4);
    if(snap.phase===PHASE.lava){
      const u=Math.min(1,snap.phaseT/3.2);
      lava.position.set(0,0.2,28-u*26);
    }else if(snap.phase===PHASE.quake)lava.position.set(0,-1.2,34);
    else lava.position.set(0,-8,40);
    shake=snap.phase===PHASE.quake?0.18:snap.phase===PHASE.lava?0.1:0;
    const seen=new Set();
    for(const p of (net.peers||[])){
      if(!p||!p.id||p.id===selfId)continue;
      seen.add(p.id);
      let av=peers.get(p.id);
      if(!av){
        av=createHuman(THREE,{...mats,suit:pbr(THREE,metal,{color:0x9db7d8,metalness:0.12,roughness:0.5})},{helmet:false,name:"peer-"+p.id});
        peerRoot.add(av);
        peers.set(p.id,av);
      }
      av.visible=true;
      av.position.set(p.x||0,0,p.z||0);
      av.rotation.y=p.yaw||0;
    }
    for(const [id,av] of peers){
      if(!seen.has(id)){peerRoot.remove(av);peers.delete(id);}
    }
    applyWalkCamera(camera,snap.pose,snap.look,snap.phase);
  }

  function tick(dt,snap){
    clock+=(dt||0.016);
    const onMoon=snap&&snap.area===AREA.moon;
    for(const car of cars){
      car.visible=!!onMoon;
      if(!onMoon)continue;
      const t=clock*0.35+car.userData.offset;
      const z=-28+((t*9)%70);
      const hover=METERS.hoverGap+Math.sin(clock*3+car.userData.offset)*0.06;
      car.position.set(car.userData.lane,hover-METERS.hoverGap,z);
      car.rotation.y=0;
    }
    if(onMoon){
      streetLife.tick(dt||0.016,snap.pose);
      earthCrowd.tick(dt||0.016,snap.pose);
    }else{
      streetLife.setActive(false);
      earthCrowd.setActive(false);
    }
    if(flash>0){
      flash=Math.max(0,flash-(dt||0.016)*1.2);
      if("ACESFilmicToneMapping" in THREE)renderer.toneMappingExposure=baseExposure+flash;
    }else if("ACESFilmicToneMapping" in THREE && renderer.toneMappingExposure!==baseExposure && !(snap&&snap.area===AREA.voyage)){
      renderer.toneMappingExposure=baseExposure;
    }
    if(snap)applyWalkCamera(camera,snap.pose,snap.look,snap.phase);
    if(shake){
      camera.position.x+=(Math.random()-0.5)*shake;
      camera.position.y+=(Math.random()-0.5)*shake*0.6;
    }
    renderer.render(scene,camera);
  }

  function resize(w,h){
    width=Math.max(1,w||390);height=Math.max(1,h||844);
    renderer.setSize(width,height,false);
    fitCameraForEscape(camera,width,height,lastPhase);
    camera.updateProjectionMatrix();
  }

  function pick(clientX,clientY){
    if(!moonRoot.visible||!canvas.getBoundingClientRect)return null;
    const r=canvas.getBoundingClientRect();
    mouse.x=((clientX-r.left)/r.width)*2-1;
    mouse.y=-((clientY-r.top)/r.height)*2+1;
    ray.setFromCamera(mouse,camera);
    const hits=ray.intersectObjects(shops.children,true);
    const hit=hits.find(h=>h.object&&h.object.userData&&(h.object.userData.shopId||h.object.userData.type==="shop"));
    if(!hit)return null;
    return {type:"shop",id:hit.object.userData.shopId||hit.object.userData.id};
  }

  function dispose(){
    renderer.dispose();
    scene.traverse(obj=>{
      if(obj.geometry&&obj.geometry.dispose)obj.geometry.dispose();
      const list=Array.isArray(obj.material)?obj.material:[obj.material];
      for(const m of list){
        if(!m)continue;
        if(m.dispose)m.dispose();
      }
    });
    if(envMap&&envMap.dispose)envMap.dispose();
    peers.clear();
    streetLife.setActive(false);
    streetLife.reset();
    earthCrowd.setActive(false);
    earthCrowd.reset();
    resetSkyEarth();
  }

  resize(canvas.width||390,canvas.height||844);
  return {
    sync,tick,resize,pick,dispose,camera,scene,renderer,
    triangleCount:()=>countTriangles(scene),
    street:streetLife,
    crowd:earthCrowd,
    skyEarth,
    applyVoyageBodies,
    applySkyEarth,
    resetSkyEarth,
    moonGround,
    cars
  };
}
