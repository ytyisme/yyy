import { AREA, CUP_SLOT, KITCHEN_FOCUS, LAYOUT, NOODLE_BUILD_ID, currentCustomer } from './noodle-stand.mjs';
import { fitCameraForNoodleStand } from './noodle-stand-camera.mjs';

export { NOODLE_BUILD_ID };

function mat(THREE,color,opts={}){
  return new THREE.MeshStandardMaterial({color,roughness:opts.roughness??0.45,metalness:opts.metalness??0.05,...opts});
}

function box(THREE,w,h,d,material){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.castShadow=true; mesh.receiveShadow=true;
  return mesh;
}

function cyl(THREE,rt,rb,h,material,seg=18){
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),material);
  mesh.castShadow=true; mesh.receiveShadow=true;
  return mesh;
}

function sph(THREE,r,material,seg=18){
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(r,seg,seg),material);
  mesh.castShadow=true; mesh.receiveShadow=true;
  return mesh;
}

function mark(obj,type,id){
  obj.userData={type,id:id||type};
  obj.traverse(child=>{if(!child.userData||!child.userData.type)child.userData={type,id:id||type};});
  return obj;
}

function labelTexture(text,bg='#fff6e8',fg='#2a1c12'){
  const c=document.createElement('canvas');
  c.width=256; c.height=128;
  const g=c.getContext('2d');
  g.fillStyle=bg; g.fillRect(0,0,256,128);
  g.strokeStyle='#5a3a24'; g.lineWidth=6; g.strokeRect(6,6,244,116);
  g.fillStyle=fg; g.font='bold 36px sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  const lines=String(text).split('\n');
  lines.forEach((line,i)=>g.fillText(line,128,64+(i-(lines.length-1)/2)*40));
  return c;
}

function makeSign(THREE,text,w=0.42,h=0.2){
  const tex=new THREE.CanvasTexture(labelTexture(text));
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true}));
  mesh.userData.kind='sign';
  return mesh;
}

function glassBowlMat(THREE,inner=false){
  if(THREE.MeshPhysicalMaterial){
    return new THREE.MeshPhysicalMaterial({
      color:inner?'#e8f7fb':'#d7f3fb',transparent:true,opacity:inner?0.28:0.38,
      roughness:0.06,metalness:0.04,transmission:0.78,thickness:inner?0.04:0.1,clearcoat:0.7,side:THREE.DoubleSide
    });
  }
  return new THREE.MeshStandardMaterial({color:'#d7f3fb',transparent:true,opacity:0.4,roughness:0.08,metalness:0.05,side:THREE.DoubleSide});
}

function ceramicBowlMat(THREE,inner=false){
  return mat(THREE,inner?'#fff8ef':'#f4eee4',{roughness:inner?0.28:0.32,metalness:0.04,side:THREE.DoubleSide});
}

function makeOpenVessel(THREE,topR,botR,height,wall,outerMat,innerMat){
  const g=new THREE.Group();
  const outer=new THREE.Mesh(new THREE.CylinderGeometry(topR,botR,height,28,1,true),outerMat);
  outer.name='body'; outer.castShadow=true; outer.receiveShadow=true;
  const inner=new THREE.Mesh(new THREE.CylinderGeometry(topR-wall,botR-wall,height-0.004,28,1,true),innerMat);
  inner.name='body-inner'; inner.scale.x=-1; inner.castShadow=false;
  const rim=new THREE.Mesh(new THREE.RingGeometry(topR-wall,topR,28),outerMat);
  rim.rotation.x=-Math.PI/2; rim.position.y=height/2; rim.name='open-rim';
  const bottom=new THREE.Mesh(new THREE.CircleGeometry(botR-wall,28),innerMat);
  bottom.rotation.x=-Math.PI/2; bottom.position.y=-height/2+0.002; bottom.name='vessel-bottom';
  const foot=new THREE.Mesh(new THREE.CircleGeometry(botR,28),outerMat);
  foot.rotation.x=Math.PI/2; foot.position.y=-height/2; foot.name='vessel-foot';
  g.add(outer,inner,rim,bottom,foot);
  return g;
}

function makeNoodlePile(THREE,scale=1){
  const g=new THREE.Group(); g.name='noodles';
  const dough=mat(THREE,'#e6c15a',{roughness:0.48});
  for(let i=0;i<9;i++){
    const pts=[];
    for(let s=0;s<=8;s++){
      const t=s/8;
      pts.push(new THREE.Vector3(
        Math.sin(t*5.5+i*1.2)*0.045*scale,
        (0.01+Math.sin(t*3.2+i)*0.012)*scale,
        (t-0.5)*0.13*scale
      ));
    }
    const curve=new THREE.CatmullRomCurve3(pts);
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,10,0.0065*scale,5,false),dough);
    mesh.castShadow=true;
    g.add(mesh);
  }
  return g;
}

function makeBowl(THREE,kind){
  const group=new THREE.Group();
  const outer=kind==='glass'?glassBowlMat(THREE,false):ceramicBowlMat(THREE,false);
  const inner=kind==='glass'?glassBowlMat(THREE,true):ceramicBowlMat(THREE,true);
  const vessel=makeOpenVessel(THREE,0.16,0.12,0.15,0.012,outer,inner);
  group.add(vessel);
  if(kind!=='glass'){
    const rim=new THREE.Mesh(new THREE.TorusGeometry(0.162,0.008,8,28),mat(THREE,'#3a6ea5',{roughness:0.35}));
    rim.rotation.x=Math.PI/2; rim.position.y=0.075; rim.userData.openRim=true; group.add(rim);
  }
  const soup=cyl(THREE,0.13,0.11,0.045,mat(THREE,'#f5e6c8',{roughness:0.7,transparent:true,opacity:0.92}),22);
  soup.name='soup'; soup.position.y=-0.02; soup.visible=false; group.add(soup);
  const noodles=makeNoodlePile(THREE,1); noodles.visible=false; noodles.position.y=0.01; group.add(noodles);
  const egg=new THREE.Group(); egg.name='egg'; egg.visible=false;
  const white=new THREE.Mesh(new THREE.SphereGeometry(0.048,16,12,0,Math.PI*2,0,Math.PI/2),mat(THREE,'#fff8e8',{roughness:0.45}));
  white.rotation.x=Math.PI;
  const yolk=new THREE.Mesh(new THREE.SphereGeometry(0.024,12,10,0,Math.PI*2,0,Math.PI/2),mat(THREE,'#f0b429',{roughness:0.35}));
  yolk.position.y=0.002; egg.add(white,yolk); egg.position.set(0.045,0.035,0.015);
  group.add(egg);
  const chili=new THREE.Group(); chili.name='chili'; chili.visible=false;
  for(let i=0;i<14;i++){
    const flake=sph(THREE,0.006+ (i%3)*0.002,mat(THREE,i%2?'#c0392b':'#a93226',{roughness:0.7}),6);
    flake.position.set(Math.cos(i*1.1)*0.055,0.04,Math.sin(i*1.1)*0.05);
    chili.add(flake);
  }
  group.add(chili);
  const onion=new THREE.Group(); onion.name='onion'; onion.visible=false;
  for(let i=0;i<7;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.01,0.003,6,10),mat(THREE,i%2?'#6fbf57':'#f4f0e4',{roughness:0.5}));
    ring.rotation.x=Math.PI/2.5; ring.position.set(Math.cos(i+0.3)*0.05,0.045,Math.sin(i+0.3)*0.05);
    onion.add(ring);
  }
  group.add(onion);
  group.userData.kind=kind;
  return group;
}

function syncBowlContents(mesh,bowl){
  if(!mesh)return;
  const soup=mesh.getObjectByName('soup');
  const noodles=mesh.getObjectByName('noodles');
  const egg=mesh.getObjectByName('egg');
  const chili=mesh.getObjectByName('chili');
  const onion=mesh.getObjectByName('onion');
  if(soup){
    soup.visible=!!bowl&&!!bowl.soup;
    if(bowl&&bowl.soup&&soup.material){
      soup.material.color.set(bowl.soup==='spicy'?'#c0392b':'#f3ecd0');
    }
  }
  if(noodles)noodles.visible=!!bowl&&(bowl.noodles==='streaming'||bowl.noodles==='cut');
  if(egg)egg.visible=!!bowl&&!!bowl.egg;
  if(chili)chili.visible=!!bowl&&!!bowl.chili;
  if(onion)onion.visible=!!bowl&&!!bowl.onion;
}

function makeMachine(THREE){
  const g=new THREE.Group();
  const body=box(THREE,0.66,0.62,0.48,mat(THREE,'#d9a24a',{roughness:0.35,metalness:0.12}));
  body.position.y=0.4;
  const trim=box(THREE,0.68,0.04,0.5,mat(THREE,'#c0c6cc',{roughness:0.25,metalness:0.45}));
  trim.position.y=0.72;
  const hopperGlass=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.24,0.28,16,1,true),glassBowlMat(THREE));
  hopperGlass.position.y=0.9;
  const hopperBottom=new THREE.Mesh(new THREE.CircleGeometry(0.24,16),mat(THREE,'#c8892c',{roughness:0.4}));
  hopperBottom.rotation.x=-Math.PI/2; hopperBottom.position.y=0.76;
  const dough=sph(THREE,0.12,mat(THREE,'#e6c15a',{roughness:0.55}),12); dough.position.y=0.9; dough.scale.y=0.7;
  const roller=cyl(THREE,0.04,0.04,0.28,mat(THREE,'#b8bec4',{roughness:0.2,metalness:0.55}),12);
  roller.rotation.z=Math.PI/2; roller.position.set(0,0.58,0.22);
  const nozzle=cyl(THREE,0.035,0.05,0.18,mat(THREE,'#8a8f95',{roughness:0.22,metalness:0.5}),12);
  nozzle.position.set(0,0.22,0.3); nozzle.rotation.x=Math.PI/2.5;
  const button=sph(THREE,0.055,mat(THREE,'#d64545',{roughness:0.3}),12);
  button.position.set(0.24,0.58,0.26);
  const panel=makeSign(THREE,'接面机\n点一下出面',0.4,0.2);
  panel.position.set(0,0.68,0.26);
  g.add(body,trim,hopperGlass,hopperBottom,dough,roller,nozzle,button,panel);
  mark(g,'machine');
  g.userData.nozzle=nozzle;
  return g;
}

function makePot(THREE,kind){
  const g=new THREE.Group();
  const color=kind==='spicy'?'#c0392b':'#f3ecd0';
  const potMat=mat(THREE,'#5a5f66',{roughness:0.22,metalness:0.45,side:THREE.DoubleSide});
  const innerMat=mat(THREE,'#6a7076',{roughness:0.28,metalness:0.3,side:THREE.DoubleSide});
  const vessel=makeOpenVessel(THREE,0.17,0.145,0.17,0.014,potMat,innerMat);
  const broth=cyl(THREE,0.14,0.13,0.08,mat(THREE,color,{roughness:0.65,transparent:true,opacity:0.94}),20);
  broth.position.y=-0.01; broth.name='pot-broth';
  const handle=new THREE.Mesh(new THREE.TorusGeometry(0.06,0.01,8,16,Math.PI),mat(THREE,'#3a3a3a',{roughness:0.3,metalness:0.4}));
  handle.rotation.z=Math.PI/2; handle.position.set(0.2,0.02,0);
  const sign=makeSign(THREE,kind==='spicy'?'辣椒汤':'清汤',0.28,0.12);
  sign.position.set(0,0.24,0.14);
  g.add(vessel,broth,handle,sign);
  mark(g,'pot',kind);
  return g;
}

function makeHalfEgg(THREE){
  const g=new THREE.Group();
  const white=new THREE.Mesh(new THREE.SphereGeometry(0.058,16,12,0,Math.PI*2,0,Math.PI/2),mat(THREE,'#fff8e8',{roughness:0.42}));
  white.rotation.x=Math.PI;
  const yolk=new THREE.Mesh(new THREE.SphereGeometry(0.028,12,10,0,Math.PI*2,0,Math.PI/2),mat(THREE,'#f0b429',{roughness:0.32}));
  yolk.position.y=0.004;
  g.add(white,yolk);
  return g;
}

function makeSeasoning(THREE,kind){
  const g=new THREE.Group();
  const dishMat=mat(THREE,kind==='chili'?'#8a3a22':'#3f6a32',{roughness:0.4,side:THREE.DoubleSide});
  const vessel=makeOpenVessel(THREE,0.095,0.08,0.065,0.01,dishMat,dishMat);
  const pile=new THREE.Group();
  if(kind==='chili'){
    for(let i=0;i<28;i++){
      const grain=sph(THREE,0.007+(i%4)*0.002,mat(THREE,i%2?'#c0392b':'#922b21',{roughness:0.75}),5);
      grain.position.set(Math.cos(i*1.3)*0.04,0.01+(i%5)*0.004,Math.sin(i*1.3)*0.035);
      pile.add(grain);
    }
  }else{
    for(let i=0;i<12;i++){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(0.011,0.0035,6,10),mat(THREE,i%2?'#6fbf57':'#f4f0e4',{roughness:0.5}));
      ring.rotation.set(Math.PI/2.3,0,i);
      ring.position.set(Math.cos(i)*0.035,0.015,Math.sin(i)*0.03);
      pile.add(ring);
    }
  }
  const sign=makeSign(THREE,kind==='chili'?'辣椒粉':'葱花',0.26,0.12);
  sign.position.set(0,0.2,0.08);
  g.add(vessel,pile,sign);
  mark(g,kind);
  return g;
}

function drinkColor(kind){
  if(kind==='orange')return '#f39c12';
  if(kind==='cola')return '#3b2214';
  return '#c8e8ff';
}

function makeCup(THREE,id){
  const g=new THREE.Group();
  const glass=glassBowlMat(THREE);
  const vessel=makeOpenVessel(THREE,0.055,0.045,0.12,0.006,glass,glass);
  const liquid=cyl(THREE,0.042,0.038,0.1,mat(THREE,'#c8e8ff',{roughness:0.2,transparent:true,opacity:0.55,metalness:0.02}),16);
  liquid.name='liquid'; liquid.position.y=-0.01; liquid.visible=false; liquid.scale.y=0.01;
  const bubbles=new THREE.Group(); bubbles.name='bubbles'; bubbles.visible=false;
  for(let i=0;i<8;i++){
    const b=sph(THREE,0.004,mat(THREE,'#f4e8d0',{transparent:true,opacity:0.55,roughness:0.2}),6);
    b.position.set(Math.cos(i)*0.02,-0.02,Math.sin(i)*0.018);
    bubbles.add(b);
  }
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.075,0.007,8,20),mat(THREE,'#ffd24a',{roughness:0.35,metalness:0.2,emissive:'#ffcc33',emissiveIntensity:0.55}));
  ring.name='select-ring'; ring.rotation.x=Math.PI/2; ring.position.y=-0.055; ring.visible=false;
  g.add(vessel,liquid,bubbles,ring);
  mark(g,'cup',id);
  return g;
}

function makeDrinkMachine(THREE){
  const g=new THREE.Group();
  const k=LAYOUT.kitchen;
  const body=box(THREE,k.drinkMachine.w,k.drinkMachine.h,k.drinkMachine.d,mat(THREE,'#e8e4de',{roughness:0.35,metalness:0.12}));
  body.position.set(k.drinkMachine.x,k.drinkMachine.y,k.drinkMachine.z);
  const face=box(THREE,0.66,0.7,0.04,mat(THREE,'#cfd4d8',{roughness:0.3,metalness:0.2}));
  face.position.set(k.drinkMachine.x,0.7,k.drinkMachine.z+0.24);
  const tanks=[
    {id:'orange',color:'#f39c12',x:-2.78,label:'橙汁'},
    {id:'water',color:'#7ec8e3',x:-2.55,label:'水'},
    {id:'cola',color:'#3b2214',x:-2.32,label:'可乐'}
  ];
  for(const tank of tanks){
    const jar=cyl(THREE,0.07,0.07,0.28,mat(THREE,tank.color,{roughness:0.25,transparent:true,opacity:tank.id==='water'?0.45:0.85,metalness:0.05}),14);
    jar.position.set(tank.x,0.95,k.drinkMachine.z+0.08);
    const btn=box(THREE,0.16,0.12,0.05,mat(THREE,tank.color,{roughness:0.4}));
    btn.position.set(tank.x,0.72,k.drinkMachine.z+0.27);
    mark(btn,'drink',tank.id);
    const sign=makeSign(THREE,tank.label,0.18,0.1);
    sign.position.set(tank.x,0.86,k.drinkMachine.z+0.28);
    mark(sign,'drink',tank.id);
    g.add(jar,btn,sign);
  }
  const spout=cyl(THREE,0.018,0.018,0.22,mat(THREE,'#8a8f95',{roughness:0.2,metalness:0.55}),10);
  spout.position.set(k.nozzle.x,k.nozzle.y+0.12,k.nozzle.z); spout.rotation.x=Math.PI/2.2;
  const tip=cyl(THREE,0.012,0.016,0.05,mat(THREE,'#8a8f95',{roughness:0.2,metalness:0.55}),8);
  tip.position.set(k.nozzle.x,k.nozzle.y,k.nozzle.z+0.02);
  const pad=box(THREE,k.dispense.w,0.04,k.dispense.d,mat(THREE,'#d0d4d8',{roughness:0.4,metalness:0.15}));
  pad.position.set(k.dispense.x,k.dispense.y,k.dispense.z); mark(pad,'dispense');
  const padSign=makeSign(THREE,'出液口',0.28,0.1); padSign.position.set(k.dispense.x,0.28,k.dispense.z+0.2);
  const tray=box(THREE,k.drinkTray.w,0.05,k.drinkTray.d,mat(THREE,'#efe0c4',{roughness:0.5}));
  tray.position.set(k.drinkTray.x,k.drinkTray.y,k.drinkTray.z); mark(tray,'drink-tray');
  const traySign=makeSign(THREE,'成品托盘',0.32,0.1); traySign.position.set(k.drinkTray.x,0.28,k.drinkTray.z+0.28);
  const title=makeSign(THREE,'饮料机',0.4,0.14); title.position.set(k.drinkMachine.x,1.3,k.drinkMachine.z+0.2);
  g.add(body,face,spout,tip,pad,padSign,tray,traySign,title);
  return g;
}

function makeLadle(THREE){
  const g=new THREE.Group();
  const scoop=sph(THREE,0.06,mat(THREE,'#c0c4c8',{roughness:0.25,metalness:0.4}),12);
  scoop.scale.y=0.45;
  const soup=sph(THREE,0.04,mat(THREE,'#c0392b',{roughness:0.7}),10);
  soup.name='ladle-soup'; soup.visible=false; soup.scale.y=0.4;
  const handle=cyl(THREE,0.012,0.012,0.22,mat(THREE,'#8a5a32',{roughness:0.5}),8);
  handle.rotation.z=0.9; handle.position.set(0.1,0.08,0);
  g.add(scoop,soup,handle);
  mark(g,'ladle');
  return g;
}

function makeSpoon(THREE){
  const g=new THREE.Group();
  const scoop=sph(THREE,0.035,mat(THREE,'#c0c4c8',{roughness:0.25,metalness:0.4}),10);
  scoop.scale.y=0.4;
  const load=sph(THREE,0.02,mat(THREE,'#c0392b',{roughness:0.6}),8);
  load.name='spoon-load'; load.visible=false; load.scale.y=0.4;
  const handle=cyl(THREE,0.008,0.008,0.16,mat(THREE,'#8a5a32',{roughness:0.5}),8);
  handle.rotation.z=0.95; handle.position.set(0.07,0.05,0);
  g.add(scoop,load,handle);
  mark(g,'spoon');
  return g;
}

function makeHair(THREE,look){
  const g=new THREE.Group();
  const hairMat=mat(THREE,look.hair,{roughness:0.7});
  const style=look.hairStyle;
  if(style==='bald'){
    const side=sph(THREE,0.09,hairMat,10); side.scale.set(1.1,0.25,1); side.position.set(0,0.08,0.02); g.add(side);
  }else if(style==='spike'){
    for(let i=0;i<6;i++){const c=new THREE.Mesh(new THREE.ConeGeometry(0.03,0.12,6),hairMat);c.position.set(Math.cos(i)*0.06,0.18,Math.sin(i)*0.05);g.add(c);}
  }else if(style==='bun'||style==='lowbun'){
    g.add(sph(THREE,0.125,hairMat,10));
    const bun=sph(THREE,0.055,hairMat,10); bun.position.set(0,style==='bun'?0.2:0.08,style==='bun'?0:-0.12); g.add(bun);
  }else if(style==='tails'){
    g.add(sph(THREE,0.12,hairMat,10));
    const a=cyl(THREE,0.03,0.025,0.2,hairMat,8); a.position.set(-0.12,0.02,-0.02); a.rotation.z=0.5;
    const b=cyl(THREE,0.03,0.025,0.2,hairMat,8); b.position.set(0.12,0.02,-0.02); b.rotation.z=-0.5;
    g.add(a,b);
  }else if(style==='wave'){
    const cap=sph(THREE,0.13,hairMat,10); cap.scale.set(1.15,0.55,1.1); cap.position.y=0.08; g.add(cap);
  }else if(style==='bowl'){
    const cap=new THREE.Mesh(new THREE.SphereGeometry(0.14,12,10,0,Math.PI*2,0,Math.PI/1.7),hairMat); cap.position.y=0.04; g.add(cap);
  }else if(style==='buzz'){
    const cap=sph(THREE,0.12,hairMat,10); cap.scale.y=0.45; cap.position.y=0.08; g.add(cap);
  }else if(style==='messy'){
    g.add(sph(THREE,0.13,hairMat,10));
    for(let i=0;i<5;i++){const p=sph(THREE,0.05,hairMat,8);p.position.set(Math.cos(i)*0.08,0.14,Math.sin(i)*0.06);g.add(p);}
  }else if(style==='fade'){
    const cap=sph(THREE,0.12,hairMat,10); cap.scale.set(1,0.7,1); cap.position.y=0.06; g.add(cap);
  }else{
    g.add(sph(THREE,0.125,hairMat,10));
  }
  return g;
}

function makeAccessory(THREE,look){
  const g=new THREE.Group();
  const acc=look.accessory;
  if(acc==='glasses'){
    const ring=mat(THREE,'#222',{roughness:0.3,metalness:0.4});
    const a=cyl(THREE,0.035,0.035,0.01,ring,10); a.rotation.x=Math.PI/2; a.position.set(-0.04,0.02,0.09);
    const b=cyl(THREE,0.035,0.035,0.01,ring,10); b.rotation.x=Math.PI/2; b.position.set(0.04,0.02,0.09);
    g.add(a,b);
  }else if(acc==='cap'){
    const cap=cyl(THREE,0.13,0.13,0.05,mat(THREE,'#1f3d7a',{roughness:0.5}),12); cap.position.y=0.16;
    const brim=box(THREE,0.16,0.02,0.1,mat(THREE,'#1f3d7a',{roughness:0.5})); brim.position.set(0,0.14,0.1);
    g.add(cap,brim);
  }else if(acc==='earrings'){
    const e=sph(THREE,0.015,mat(THREE,'#f2e6a0',{metalness:0.6,roughness:0.2}),8); e.position.set(0.11,-0.04,0.02); g.add(e);
    const e2=e.clone(); e2.position.x=-0.11; g.add(e2);
  }else if(acc==='mustache'){
    const m=box(THREE,0.08,0.015,0.03,mat(THREE,'#cfc6b8',{roughness:0.7})); m.position.set(0,-0.04,0.09); g.add(m);
  }else if(acc==='clip'){
    const c=box(THREE,0.04,0.02,0.03,mat(THREE,'#f4d03f',{roughness:0.4})); c.position.set(0.08,0.14,0.04); g.add(c);
  }else if(acc==='earring'){
    const e=sph(THREE,0.018,mat(THREE,'#d4af37',{metalness:0.6,roughness:0.2}),8); e.position.set(0.11,-0.05,0.02); g.add(e);
  }else if(acc==='backpack'){
    const p=box(THREE,0.16,0.18,0.08,mat(THREE,'#2a6f97',{roughness:0.5})); p.position.set(0,-0.22,-0.12); g.add(p);
  }else if(acc==='stethoscope'){
    const t=cyl(THREE,0.015,0.015,0.18,mat(THREE,'#333',{roughness:0.3}),8); t.rotation.z=Math.PI/2; t.position.set(0,-0.08,0.1); g.add(t);
  }else if(acc==='band'){
    const b=cyl(THREE,0.04,0.04,0.02,mat(THREE,'#f4f4f4',{roughness:0.4}),10); b.rotation.z=Math.PI/2; b.position.set(0.14,-0.28,0.04); g.add(b);
  }else if(acc==='scarf'){
    const s=box(THREE,0.16,0.08,0.06,mat(THREE,'#8e2a4a',{roughness:0.6})); s.position.set(0,-0.08,0.08); g.add(s);
  }
  return g;
}

function makeCustomer(THREE,customer){
  const g=new THREE.Group();
  const skin=mat(THREE,customer.look.skin,{roughness:0.55});
  const head=sph(THREE,0.13,skin,16); head.position.y=0.62;
  const hair=makeHair(THREE,customer.look); hair.position.y=0.66;
  const acc=makeAccessory(THREE,customer.look); acc.position.y=0.62;
  const body=cyl(THREE,0.16,0.18,0.36,mat(THREE,customer.look.clothes,{roughness:0.55}),14); body.position.y=0.28;
  const name=makeSign(THREE,customer.name,0.4,0.16); name.position.set(0,1.0,0.1);
  g.add(head,hair,acc,body,name);
  mark(g,'customer',customer.id);
  g.userData.lookKey=[customer.look.skin,customer.look.hair,customer.look.hairStyle,customer.look.clothes,customer.look.accessory].join('|');
  return g;
}

function makeShopFloor(THREE,area){
  const g=new THREE.Group();
  const floorW=area==='kitchen'?7.6:5.2;
  const floor=box(THREE,floorW,0.08,3.4,mat(THREE,area==='kitchen'?'#d9b08c':'#c9a06e',{roughness:0.8}));
  floor.position.set(area==='kitchen'?-0.9:-0, -0.04, 0); floor.receiveShadow=true;
  const back=box(THREE,floorW,2.2,0.12,mat(THREE,area==='kitchen'?'#f4c892':'#e8b888',{roughness:0.7}));
  back.position.set(area==='kitchen'?-0.9:0,1.05,-1.55);
  const lamp=sph(THREE,0.08,new THREE.MeshBasicMaterial({color:'#fff3c0'})); lamp.position.set(0,1.8,0);
  g.add(floor,back,lamp);
  if(area==='kitchen'){
    const table=box(THREE,6.6,0.12,1.7,mat(THREE,'#8a5a32',{roughness:0.55})); table.position.set(-0.85,0.06,0.12);
    const lantern=cyl(THREE,0.08,0.08,0.16,mat(THREE,'#d64545',{roughness:0.5}),10); lantern.position.set(-2.8,1.6,-1.2);
    g.add(table,lantern);
  }else{
    const counter=box(THREE,2.4,0.2,0.7,mat(THREE,'#6b3f24',{roughness:0.5})); counter.position.set(0,0.1,0.25);
    const curtain=box(THREE,1.6,0.5,0.04,mat(THREE,'#c0392b',{roughness:0.6})); curtain.position.set(0,1.5,-1.48);
    g.add(counter,curtain);
  }
  return g;
}

export function createNoodleStandView(THREE,canvas,opts={}){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.setClearColor('#f3d7b0',1);
  if(renderer.shadowMap){renderer.shadowMap.enabled=true;}
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#f3d7b0');
  const camera=new THREE.PerspectiveCamera(46,1,0.1,50);
  scene.add(new THREE.AmbientLight(0xfff3e0,0.85));
  const key=new THREE.DirectionalLight(0xfff6e0,1.05); key.position.set(1.4,4.4,3.4); key.castShadow=true; scene.add(key);
  const fill=new THREE.DirectionalLight(0xffd9b0,0.4); fill.position.set(-2,2,1); scene.add(fill);

  const kitchenRoot=new THREE.Group(); kitchenRoot.name='kitchen';
  const counterRoot=new THREE.Group(); counterRoot.name='counter';
  scene.add(kitchenRoot,counterRoot);

  kitchenRoot.add(makeShopFloor(THREE,'kitchen'));
  const machine=makeMachine(THREE);
  const k=LAYOUT.kitchen;
  machine.position.set(k.machine.x,0,k.machine.z);
  kitchenRoot.add(machine);
  const pad=box(THREE,k.pad.w,k.pad.h,k.pad.d,mat(THREE,'#f4e2c0',{roughness:0.55}));
  pad.position.set(k.pad.x,k.pad.y,k.pad.z); mark(pad,'pad');
  const padSign=makeSign(THREE,'接面处',0.32,0.12); padSign.position.set(k.pad.x,0.28,k.pad.z+0.3);
  kitchenRoot.add(pad,padSign);

  const shelfBowls=new Map();
  for(const spec of [...k.glassBowls,...k.ceramicBowls]){
    const kind=spec.id.includes('glass')?'glass':'ceramic';
    const mesh=makeBowl(THREE,kind);
    mesh.position.set(spec.x,spec.y,spec.z);
    mark(mesh,'bowl',spec.id);
    kitchenRoot.add(mesh);
    shelfBowls.set(spec.id,mesh);
  }
  const eggPlate=box(THREE,k.eggPlate.w,0.04,k.eggPlate.d,mat(THREE,'#eee4d2',{roughness:0.5}));
  eggPlate.position.set(k.eggPlate.x,k.eggPlate.y,k.eggPlate.z);
  kitchenRoot.add(eggPlate);
  const eggMeshes=new Map();
  for(const spec of k.eggs){
    const mesh=makeHalfEgg(THREE);
    mesh.position.set(spec.x,spec.y+0.04,spec.z);
    mark(mesh,'egg',spec.id);
    kitchenRoot.add(mesh);
    eggMeshes.set(spec.id,mesh);
  }
  const spicy=makePot(THREE,'spicy'); spicy.position.set(k.spicyPot.x,k.spicyPot.y,k.spicyPot.z);
  const clear=makePot(THREE,'clear'); clear.position.set(k.clearPot.x,k.clearPot.y,k.clearPot.z);
  const chili=makeSeasoning(THREE,'chili'); chili.position.set(k.chili.x,k.chili.y,k.chili.z);
  const onion=makeSeasoning(THREE,'onion'); onion.position.set(k.onion.x,k.onion.y,k.onion.z);
  const ladle=makeLadle(THREE); ladle.position.set(k.ladle.x,k.ladle.y,k.ladle.z);
  const spoon=makeSpoon(THREE); spoon.position.set(k.spoon.x,k.spoon.y,k.spoon.z);
  kitchenRoot.add(spicy,clear,chili,onion,ladle,spoon);
  kitchenRoot.add(makeDrinkMachine(THREE));
  const cupMeshes=new Map();
  for(const spec of k.cups){
    const mesh=makeCup(THREE,spec.id);
    mesh.position.set(spec.x,spec.y,spec.z);
    kitchenRoot.add(mesh);
    cupMeshes.set(spec.id,mesh);
  }
  const drinkStream=cyl(THREE,0.01,0.01,0.22,mat(THREE,'#f39c12',{roughness:0.2,transparent:true,opacity:0.7}),8);
  drinkStream.name='drink-stream'; drinkStream.visible=false;
  drinkStream.position.set(k.nozzle.x,k.nozzle.y-0.08,k.nozzle.z);
  kitchenRoot.add(drinkStream);
  let heldPoint=null;

  const stream=cyl(THREE,0.02,0.02,0.55,mat(THREE,'#f0d48a',{roughness:0.5}),8);
  stream.name='stream'; stream.visible=false;
  stream.position.set(k.machine.x,0.42,k.machine.z+0.28);
  kitchenRoot.add(stream);
  const drop=cyl(THREE,0.03,0.03,0.12,mat(THREE,'#efd089',{roughness:0.5}),8);
  drop.name='drop'; drop.visible=false; kitchenRoot.add(drop);
  const addFx=new THREE.Group(); addFx.name='add-fx'; addFx.visible=false;
  const fxBits=[];
  for(let i=0;i<8;i++){
    const bit=sph(THREE,0.018,mat(THREE,'#c0392b',{roughness:0.5}),8);
    addFx.add(bit); fxBits.push(bit);
  }
  kitchenRoot.add(addFx);
  const fxOrigin={
    'add-soup-spicy':{x:k.spicyPot.x,y:k.spicyPot.y+0.22,z:k.spicyPot.z,color:'#c0392b'},
    'add-soup-clear':{x:k.clearPot.x,y:k.clearPot.y+0.22,z:k.clearPot.z,color:'#f3ecd0'},
    'add-chili':{x:k.chili.x,y:k.chili.y+0.18,z:k.chili.z,color:'#c0392b'},
    'add-onion':{x:k.onion.x,y:k.onion.y+0.18,z:k.onion.z,color:'#6fbf57'}
  };
  let fxT=-1, fxKind=null, lastAddAction=null;
  let placeAnim=null, lastPlaceAction=null;

  counterRoot.add(makeShopFloor(THREE,'counter'));
  const serve=box(THREE,LAYOUT.counter.serve.w,0.05,LAYOUT.counter.serve.d,mat(THREE,'#efe0c4',{roughness:0.55}));
  serve.position.set(LAYOUT.counter.serve.x,LAYOUT.counter.serve.y,LAYOUT.counter.serve.z);
  mark(serve,'serve');
  const serveSign=makeSign(THREE,'交面处',0.32,0.12); serveSign.position.set(0,0.36,0.5);
  counterRoot.add(serve,serveSign);

  let customerMesh=null;
  const workBowlKitchen=makeBowl(THREE,'ceramic');
  workBowlKitchen.name='work-bowl-kitchen'; workBowlKitchen.visible=false;
  mark(workBowlKitchen,'bowl','current');
  kitchenRoot.add(workBowlKitchen);
  const workBowlCounter=makeBowl(THREE,'ceramic');
  workBowlCounter.name='work-bowl-counter'; workBowlCounter.visible=false;
  mark(workBowlCounter,'bowl','current');
  workBowlCounter.position.set(LAYOUT.counter.serve.x,0.28,LAYOUT.counter.serve.z);
  counterRoot.add(workBowlCounter);

  const raycaster=new THREE.Raycaster();
  const pointer=new THREE.Vector2();
  let area=AREA.kitchen;
  let cuttingT=-1;
  let lastSnap=null;
  let lastSize={w:1,h:1};
  let lastFocus=null;

  function replaceWorkBowl(kind,target){
    if(target.userData.kind===kind&&target.userData.ready)return;
    target.userData.kind=kind;
    target.userData.ready=true;
    const outer=kind==='glass'?glassBowlMat(THREE,false):ceramicBowlMat(THREE,false);
    const inner=kind==='glass'?glassBowlMat(THREE,true):ceramicBowlMat(THREE,true);
    target.traverse(child=>{
      if(!child.isMesh||!child.name)return;
      if(child.name==='body'||child.name==='open-rim'||child.name==='vessel-foot')child.material=outer;
      if(child.name==='body-inner'||child.name==='vessel-bottom')child.material=inner;
    });
  }

  function cupWorldPos(cup,trayList){
    if(cup.sold||cup.slot===CUP_SLOT.served)return null;
    if(heldPoint&&lastSnap&&lastSnap.held&&lastSnap.held.type==='cup'&&lastSnap.held.id===cup.id){
      return {x:heldPoint.x,y:heldPoint.y,z:heldPoint.z};
    }
    if(lastSnap&&lastSnap.selectedCupId===cup.id&&lastSnap.area===AREA.counter){
      const c=LAYOUT.counter.serveCup||{x:0.32,y:0.24,z:0.22};
      return {x:c.x,y:c.y,z:c.z};
    }
    if(cup.slot==='nozzle')return {x:k.dispense.x,y:k.dispense.y+0.1,z:k.dispense.z};
    if(cup.slot==='tray'){
      const idx=Math.max(0,trayList.findIndex(item=>item.id===cup.id));
      const col=idx%5, row=Math.floor(idx/5);
      return {x:k.drinkTray.x-0.24+col*0.14,y:k.drinkTray.y+0.1,z:k.drinkTray.z-0.08+row*0.16};
    }
    const home=k.cups.find(item=>item.id===cup.id)||{x:0,y:0.16,z:0.6};
    return {x:home.x,y:home.y,z:home.z};
  }

  function syncCup(mesh,cup,trayList){
    if(!mesh||!cup)return;
    if(cup.sold||cup.slot===CUP_SLOT.served){
      mesh.visible=false;
      return;
    }
    mesh.visible=true;
    const selected=!!(lastSnap&&lastSnap.selectedCupId===cup.id);
    const ring=mesh.getObjectByName('select-ring');
    if(ring)ring.visible=selected;
    const dest=selected&&lastSnap.area===AREA.counter?counterRoot:kitchenRoot;
    if(mesh.parent!==dest)dest.add(mesh);
    if(placeAnim&&placeAnim.kind==='cup'&&placeAnim.id===cup.id&&placeAnim.t<0.28)return;
    const pos=cupWorldPos(cup,trayList);
    if(!pos){mesh.visible=false;return;}
    mesh.position.set(pos.x,pos.y,pos.z);
    const liquid=mesh.getObjectByName('liquid');
    const bubbles=mesh.getObjectByName('bubbles');
    const fill=cup.fill||0;
    if(liquid){
      const has=!!cup.drink&&fill>0;
      liquid.visible=has;
      if(has){
        liquid.material.color.set(drinkColor(cup.drink));
        liquid.material.opacity=cup.drink==='water'?0.35:0.82;
        liquid.scale.y=Math.max(0.08,fill);
        liquid.position.y=-0.05+0.05*fill;
      }
    }
    if(bubbles){
      bubbles.visible=!!(cup.drink==='cola'&&fill>0.15);
    }
  }

  function sync(snap){
    const prevArea=area;
    lastSnap=snap;
    area=snap.area||AREA.kitchen;
    kitchenRoot.visible=area===AREA.kitchen;
    counterRoot.visible=area===AREA.counter;
    for(const [id,mesh] of shelfBowls){
      const bowl=snap.bowls.find(item=>item.id===id);
      const hide=bowl&&(bowl.sold||bowl.placed||snap.currentBowlId===id);
      mesh.visible=!hide;
    }
    for(const [id,mesh] of eggMeshes){
      const egg=snap.eggs.find(item=>item.id===id);
      mesh.visible=!!egg&&!egg.used&&!egg.sold&&!(snap.held&&snap.held.type==='egg'&&snap.held.id===id);
    }
    const bowl=snap.currentBowl;
    const showKitchen=area===AREA.kitchen&&bowl&&!bowl.sold;
    const showCounter=area===AREA.counter&&bowl&&!bowl.sold;
    workBowlKitchen.visible=!!showKitchen;
    workBowlCounter.visible=!!showCounter;
    if(bowl){
      replaceWorkBowl(bowl.kind,workBowlKitchen);
      replaceWorkBowl(bowl.kind,workBowlCounter);
      if(!(placeAnim&&placeAnim.kind==='bowl'&&placeAnim.t<0.28)){
        workBowlKitchen.position.set(k.pad.x,k.pad.y+0.12,k.pad.z);
      }
      syncBowlContents(workBowlKitchen,bowl);
      syncBowlContents(workBowlCounter,bowl);
      mark(workBowlKitchen,'bowl',bowl.id);
      mark(workBowlCounter,'bowl',bowl.id);
    }
    stream.visible=!!(area===AREA.kitchen&&bowl&&bowl.noodles==='streaming');
    const ladleSoup=ladle.getObjectByName('ladle-soup');
    if(ladleSoup){
      ladleSoup.visible=!!(snap.held&&snap.held.type==='ladle'&&snap.held.soup);
      if(ladleSoup.visible)ladleSoup.material.color.set(snap.held.soup==='spicy'?'#c0392b':'#f3ecd0');
    }
    const spoonLoad=spoon.getObjectByName('spoon-load');
    if(spoonLoad){
      spoonLoad.visible=!!(snap.held&&snap.held.type==='spoon'&&snap.held.seasoning);
      if(spoonLoad.visible)spoonLoad.material.color.set(snap.held.seasoning==='chili'?'#c0392b':'#6fbf57');
    }
    ladle.visible=!(snap.held&&snap.held.type==='ladle');
    spoon.visible=!(snap.held&&snap.held.type==='spoon');
    const trayList=(snap.cups||[]).filter(item=>item.slot==='tray');
    for(const [id,mesh] of cupMeshes){
      const cup=(snap.cups||[]).find(item=>item.id===id);
      if(cup)syncCup(mesh,cup,trayList);
    }
    const pouring=snap.dispenser&&snap.dispenser.pouring&&snap.nozzleCup;
    drinkStream.visible=!!(area===AREA.kitchen&&pouring);
    if(pouring&&drinkStream.material&&drinkStream.material.color){
      drinkStream.material.color.set(drinkColor(snap.nozzleCup.drink||snap.dispenser.kind));
    }
    const customer=snap.customer||currentCustomer(snap);
    if(customer){
      if(!customerMesh||customerMesh.userData.custId!==customer.id){
        if(customerMesh)counterRoot.remove(customerMesh);
        customerMesh=makeCustomer(THREE,customer);
        customerMesh.userData.custId=customer.id;
        customerMesh.position.set(LAYOUT.counter.customer.x,0,LAYOUT.counter.customer.z);
        counterRoot.add(customerMesh);
      }
    }
    if(snap.lastAction==='place-bowl'&&snap.lastAction!==lastPlaceAction&&bowl){
      lastPlaceAction=snap.lastAction;
      const home=[...k.glassBowls,...k.ceramicBowls].find(item=>item.id===bowl.id)||{x:0,y:0.16,z:0.72};
      placeAnim={kind:'bowl',id:bowl.id,t:0,from:{x:home.x,y:home.y,z:home.z},to:{x:k.pad.x,y:k.pad.y+0.12,z:k.pad.z}};
      workBowlKitchen.position.set(home.x,home.y,home.z);
    }
    if(snap.lastAction==='place-cup'&&snap.lastAction!==lastPlaceAction&&snap.nozzleCup){
      lastPlaceAction=snap.lastAction;
      const cup=snap.nozzleCup;
      const home=k.cups.find(item=>item.id===cup.id)||{x:-3.25,y:0.16,z:0.62};
      placeAnim={kind:'cup',id:cup.id,t:0,from:{x:home.x,y:home.y,z:home.z},to:{x:k.dispense.x,y:k.dispense.y+0.1,z:k.dispense.z}};
      const mesh=cupMeshes.get(cup.id);
      if(mesh)mesh.position.set(home.x,home.y,home.z);
    }
    if(snap.lastAction&&snap.lastAction!==lastPlaceAction&&snap.lastAction!=='place-bowl'&&snap.lastAction!=='place-cup'){
      lastPlaceAction=snap.lastAction;
    }
    if(snap.lastAction==='cut')cuttingT=0;
    if(snap.lastAction&&snap.lastAction!==lastAddAction&&fxOrigin[snap.lastAction]){
      lastAddAction=snap.lastAction;
      fxKind=snap.lastAction;
      fxT=0;
      const origin=fxOrigin[fxKind];
      addFx.visible=true;
      for(const bit of fxBits){
        if(bit.material&&bit.material.color)bit.material.color.set(origin.color);
      }
    }
    if(snap.lastAction&&snap.lastAction!==lastAddAction)lastAddAction=snap.lastAction;
    const focus=snap.kitchenFocus||KITCHEN_FOCUS.all;
    if(focus!==lastFocus||area!==prevArea){
      lastFocus=focus;
      fitCameraForNoodleStand(camera,lastSize.w,lastSize.h,area,focus);
    }
    return snap;
  }

  function resize(w,h){
    const width=Math.max(1,w),height=Math.max(1,h);
    lastSize={w:width,h:height};
    renderer.setSize(width,height,false);
    const focus=(lastSnap&&lastSnap.kitchenFocus)||KITCHEN_FOCUS.all;
    fitCameraForNoodleStand(camera,width,height,area,focus);
  }

  function pick(cssX,cssY){
    const rect=canvas.getBoundingClientRect?canvas.getBoundingClientRect():{left:0,top:0,width:canvas.width,height:canvas.height};
    const w=rect.width||canvas.width||1,h=rect.height||canvas.height||1;
    pointer.x=((cssX-rect.left)/w)*2-1;
    pointer.y=-((cssY-rect.top)/h)*2+1;
    raycaster.setFromCamera(pointer,camera);
    const roots=area===AREA.kitchen?kitchenRoot:counterRoot;
    const hits=raycaster.intersectObject(roots,true);
    for(const hit of hits){
      let obj=hit.object;
      while(obj&&(!obj.userData||!obj.userData.type))obj=obj.parent;
      if(obj&&obj.userData&&obj.userData.type)return {type:obj.userData.type,id:obj.userData.id,point:hit.point};
    }
    return null;
  }

  function projectToTable(cssX,cssY){
    const rect=canvas.getBoundingClientRect?canvas.getBoundingClientRect():{left:0,top:0,width:canvas.width,height:canvas.height};
    const w=rect.width||canvas.width||1,h=rect.height||canvas.height||1;
    pointer.x=((cssX-rect.left)/w)*2-1;
    pointer.y=-((cssY-rect.top)/h)*2+1;
    raycaster.setFromCamera(pointer,camera);
    const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-0.16);
    const out=new THREE.Vector3();
    if(raycaster.ray.intersectPlane(plane,out))return {x:out.x,y:0.22,z:out.z};
    return null;
  }

  function setHeldPoint(point){
    heldPoint=point||null;
    if(lastSnap)sync(lastSnap);
  }

  function tick(dt,onCutDone,onPourTick){
    if(typeof onPourTick==='function')onPourTick(dt||0.016);

    if(placeAnim){
      placeAnim.t+=(dt||0.016);
      const u=Math.min(1,placeAnim.t/0.28);
      const e=1-Math.pow(1-u,2);
      const x=placeAnim.from.x+(placeAnim.to.x-placeAnim.from.x)*e;
      const y=placeAnim.from.y+(placeAnim.to.y-placeAnim.from.y)*e+0.1*Math.sin(e*Math.PI);
      const z=placeAnim.from.z+(placeAnim.to.z-placeAnim.from.z)*e;
      if(placeAnim.kind==='bowl')workBowlKitchen.position.set(x,y,z);
      if(placeAnim.kind==='cup'){
        const mesh=cupMeshes.get(placeAnim.id);
        if(mesh)mesh.position.set(x,y,z);
      }
      if(u>=1)placeAnim=null;
    }
    if(stream.visible)stream.rotation.y+=(dt||0.016)*6;
    if(cuttingT>=0){
      cuttingT+=(dt||0.016);
      drop.visible=area===AREA.kitchen;
      drop.position.set(k.pad.x,0.42-Math.min(cuttingT,0.35)*0.7,k.pad.z);
      if(cuttingT>0.4){
        drop.visible=false;
        cuttingT=-1;
        if(typeof onCutDone==='function')onCutDone();
      }
    }
    if(fxT>=0&&fxKind){
      const origin=fxOrigin[fxKind];
      const dest={x:k.pad.x,y:k.pad.y+0.22,z:k.pad.z};
      fxT+=(dt||0.016);
      const u=Math.min(1,fxT/0.4);
      addFx.visible=area===AREA.kitchen;
      fxBits.forEach((bit,i)=>{
        const wobble=Math.sin(i*1.7+fxT*10)*0.05;
        bit.position.set(
          origin.x+(dest.x-origin.x)*u+wobble,
          origin.y+(dest.y-origin.y)*u+0.18*(1-u)*Math.sin(u*Math.PI),
          origin.z+(dest.z-origin.z)*u
        );
      });
      if(fxT>0.45){addFx.visible=false;fxT=-1;fxKind=null;}
    }
    if(lastSnap&&lastSnap.nozzleCup&&lastSnap.nozzleCup.drink==='cola'){
      const mesh=cupMeshes.get(lastSnap.nozzleCup.id);
      const bubbles=mesh&&mesh.getObjectByName('bubbles');
      if(bubbles){
        bubbles.children.forEach((b,i)=>{
          b.position.y=(-0.04+((b.position.y+0.06+((dt||0.016)*0.12+i*0.01))%0.08));
        });
      }
    }
    renderer.render(scene,camera);
  }

  return {scene,camera,renderer,sync,resize,pick,tick,projectToTable,setHeldPoint,kitchenRoot,counterRoot,shelfBowls,eggMeshes,cupMeshes,workBowlKitchen,workBowlCounter,machine,stream,dispose(){renderer.dispose();}};
}
