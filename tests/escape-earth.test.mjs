import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {after,describe,it} from 'node:test';
import * as THREE from '../lib/three.module.js';
import {
  AREA, ESCAPE_BUILD_ID, HINT, LINE, BROADCAST_LINE, CROWD_COUNT, CROWD_POSES, EARTH_SKY, HUG_CAPTION, MOON_SPAWN, OVERLOOK, SKY_EVENT, SKY_TIMING, NET_POSE_LIMIT, PHASE, SHOP, START_COINS, STALLS, STREET, STREET_LAYOUT, TIMING, WALK_LIMIT,
  canWalk, createEscapeGame, earthFacingYaw, facingEarthAmount, moonBlocked, nearOverlook, phaseArea, poseCountsOk, stallBox, stepSkyEvent, totalShopCost, totalStallCost, voyageBody
} from '../lib/escape-earth.mjs';
import {allTargetsVisible, escapeFocusTargets, fitCameraForEscape} from '../lib/escape-earth-camera.mjs';
import {NET_STATUS, PUBLIC_PATH, createEscapeNet, netStatusText} from '../lib/escape-earth-net.mjs';
import {paintEarth} from '../lib/escape-earth-view.mjs';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(join(root,p),'utf8');

function clockGame(){
  let t=0;
  const game=createEscapeGame({now:()=>t});
  return {
    game,
    set(v){t=v;return game.tick();},
    add(v){t+=v;return game.tick();}
  };
}

function toInvite(ctrl){
  ctrl.game.start();
  let snap=ctrl.add(1.6);
  assert.equal(snap.phase,PHASE.night);
  snap=ctrl.add(TIMING.night);
  assert.equal(snap.phase,PHASE.track);
  assert.equal(snap.trainProgress,0);
  snap=ctrl.add(TIMING.track-0.01);
  assert.equal(snap.phase,PHASE.track);
  assert.ok(snap.trackProgress<1);
  snap=ctrl.add(0.01);
  assert.equal(snap.phase,PHASE.train);
  assert.equal(snap.trackProgress,1);
  snap=ctrl.add(TIMING.train);
  assert.equal(snap.phase,PHASE.invite);
  assert.equal(snap.canChoose,true);
  assert.equal(snap.line,LINE);
  return snap;
}

describe('escape earth build and story order',()=>{
  it('uses escape-20261120b, exact line, two shop-safe coins and virtual goods',()=>{
    assert.equal(ESCAPE_BUILD_ID,'escape-20261120b');
    assert.equal(LINE,'时间不早了，快上车吧！');
    assert.equal(BROADCAST_LINE,'车载广播：时间不早了，快上车吧！');
    assert.equal(TIMING.refuseWait,10);
    assert.equal(START_COINS,200);
    assert.equal(SHOP.length,5);
    assert.ok(totalShopCost()<START_COINS);
    assert.match(HINT.intro,/不用建房间/);
    assert.match(HINT.moon,/小吃街/);
    assert.match(HINT.moon,/悬浮/);
  });

  it('goes night, extends the track fully, then the train, then the invite',()=>{
    const ctrl=clockGame();
    toInvite(ctrl);
  });

  it('locks accept and refuse so both branches cannot run',()=>{
    const ctrl=clockGame();
    toInvite(ctrl);
    const yes=ctrl.game.accept();
    assert.equal(yes.ok,true);
    assert.equal(ctrl.game.snapshot().phase,PHASE.board);
    assert.equal(ctrl.game.snapshot().locked,true);
    const no=ctrl.game.refuse();
    assert.equal(no.ok,false);
    assert.equal(no.reason,'choice-locked');
    assert.equal(ctrl.game.snapshot().phase,PHASE.board);
    const again=ctrl.game.accept();
    assert.equal(again.ok,false);
  });

  it('keeps refuse waiting until the exact 10 second boundary, then quakes and lava, then a stable fail',()=>{
    const ctrl=clockGame();
    toInvite(ctrl);
    assert.equal(ctrl.game.refuse().ok,true);
    const still=ctrl.add(9.99);
    assert.equal(still.phase,PHASE.refuse);
    assert.equal(still.studentGone,false);
    const gone=ctrl.add(0.01);
    assert.equal(gone.phase,PHASE.quake);
    assert.equal(gone.studentGone,true);
    const lava=ctrl.add(TIMING.quake);
    assert.equal(lava.phase,PHASE.lava);
    const dead=ctrl.add(TIMING.lava);
    assert.equal(dead.phase,PHASE.dead);
    assert.equal(dead.finished,true);
    const later=ctrl.add(5);
    assert.equal(later.phase,PHASE.dead);
  });

  it('plays a voyage and arrives on the moon where shopping uses only virtual coins',()=>{
    const ctrl=clockGame();
    toInvite(ctrl);
    ctrl.game.accept();
    assert.equal(ctrl.add(TIMING.board).phase,PHASE.voyage);
    const mid=ctrl.add(TIMING.voyage/2);
    assert.equal(mid.phase,PHASE.voyage);
    assert.ok(mid.voyageProgress>0 && mid.voyageProgress<1);
    const moon=ctrl.add(TIMING.voyage/2);
    assert.equal(moon.phase,PHASE.moon);
    assert.equal(moon.area,AREA.moon);
    assert.equal(ctrl.game.buy('nope').ok,false);
    const first=ctrl.game.buy('tea');
    assert.equal(first.ok,true);
    assert.equal(first.state.coins,START_COINS-12);
    assert.equal(first.state.bag[0].name,'热茶');
    for(const item of SHOP.filter(s=>s.id!=='tea')){
      assert.equal(ctrl.game.buy(item.id).ok,true);
    }
    const end=ctrl.game.snapshot();
    assert.equal(end.bag.length,5);
    assert.equal(end.coins,START_COINS-totalShopCost());
    assert.ok(end.coins>=0);
    assert.equal(ctrl.game.buy('model').ok,false);
  });

  it('blocks shopping before the moon and lets the player walk in the city and street',()=>{
    const ctrl=clockGame();
    ctrl.game.start();
    assert.equal(ctrl.game.buy('tea').ok,false);
    assert.equal(canWalk(PHASE.city),true);
    assert.equal(canWalk(PHASE.voyage),false);
    const before=ctrl.game.snapshot().pose;
    ctrl.game.move(0,-1,0.5);
    const after=ctrl.game.snapshot().pose;
    assert.ok(after.z>before.z);
  });

  it('restores a fresh run on restart',()=>{
    const ctrl=clockGame();
    toInvite(ctrl);
    ctrl.game.refuse();
    ctrl.add(10);
    ctrl.add(TIMING.quake);
    ctrl.add(TIMING.lava);
    assert.equal(ctrl.game.snapshot().phase,PHASE.dead);
    const again=ctrl.game.restart();
    assert.equal(again.state.phase,PHASE.city);
    assert.equal(again.state.choice,null);
    assert.equal(again.state.coins,START_COINS);
    assert.equal(again.state.bag.length,0);
    assert.deepEqual(again.state.sold,{});
  });
});

describe('escape earth camera and page wiring',()=>{
  it('fits portrait and landscape cameras and keeps focus targets in view',()=>{
    for(const [w,h,phase] of [[390,844,PHASE.city],[844,390,PHASE.city],[390,844,PHASE.voyage],[1280,720,PHASE.moon]]){
      const camera=new THREE.PerspectiveCamera();
      fitCameraForEscape(camera,w,h,phase);
      const vis=allTargetsVisible(camera,w,h,phase);
      assert.equal(vis.ok,true,`phase ${phase} ${w}x${h} missed ${JSON.stringify(vis.hits)}`);
      assert.ok(escapeFocusTargets(phase).length>=4);
    }
  });

  it('paints identifiable earth oceans, land and clouds',()=>{
    const {createCanvas}=stubCanvas();
    const c=createCanvas(64,64);
    const ctx=c.getContext('2d');
    paintEarth(ctx,64);
    const pix=ctx.getImageData(0,0,64,64).data;
    let blue=0,green=0,white=0;
    for(let i=0;i<pix.length;i+=4){
      const r=pix[i],g=pix[i+1],b=pix[i+2];
      if(b>r+20&&b>g)blue++;
      if(g>r+8&&g>b)green++;
      if(r>200&&g>200&&b>200)white++;
    }
    assert.ok(blue>80,'ocean');
    assert.ok(green>10,'land');
    assert.ok(white>0,'clouds or ice');
  });

  it('opens season 3 level 9 without changing the 1-5 notice or season 2 level 9',()=>{
    const page=read('season3.html');
    assert.match(page,/第1–5关已开放/);
    assert.match(page,/第8关为接面条/);
    assert.match(page,/第9关为逃离地球/);
    assert.match(page,/href="season3-lv9.html"/);
    assert.match(page,/aria-label="第 9 关，逃离地球"/);
    assert.doesNotMatch(page,/aria-label="第 9 关，待开放"/);
    const html=read('season3-lv9.html');
    assert.match(html,/escape-20261120b/);
    assert.match(html,/时间不早了，快上车吧！/);
    assert.match(html,/>好</);
    assert.match(html,/>不同意</);
    assert.match(html,/开始逃离/);
    assert.match(html,/再试一次/);
    assert.match(html,/虚拟/);
    assert.match(html,/小吃街/);
    assert.match(html,/车载广播/);
    assert.match(html,/观景广场/);
    assert.doesNotMatch(html,/穿宇航服的大学生/);
    assert.match(html,/不用建房间/);
    assert.match(html,/WASD/);
    assert.match(html,/摇杆/);
    assert.doesNotMatch(html,/<input[^>]*(房间号|room)/i);
    assert.match(html,/不用建房间/);
    const css=read('season3-lv9.css');
    assert.match(css,/z-index:\s*10060/);
    assert.match(css,/escape-choosing/);
    const js=read('season3-lv9.js');
    assert.match(js,/createEscapeNet/);
    assert.match(js,/createEscapeInput/);
    const view=read('lib/escape-earth-view.mjs');
    assert.match(view,/paintEarth/);
    const models=read('lib/escape-earth-models.mjs');
    assert.match(models,/createHoverCar/);
    assert.match(models,/createHuman/);
    assert.match(models,/createTrain/);
    assert.match(models,/train-door/);
    assert.match(models,/lava-wave/);
    assert.match(view,/earth-orb/);
    assert.match(models,/InstancedMesh/);
    assert.match(view,/dispose\(\)/);
    assert.doesNotMatch(view,/name:\"student\"/);
    assert.doesNotMatch(view,/student\.visible/);
    assert.match(view,/sky-earth-lava/);
    assert.match(view,/createEarthCrowd/);
    const data=JSON.parse(read('lib/xiaoyan-knowledge.json'));
    const s3=data.find(e=>e.id==='season3-level-9');
    const s2=data.find(e=>e.id==='level-9');
    assert.ok(s3);
    assert.equal(s3.title,'第三季第9关 · 逃离地球');
    assert.equal(s3.level,null);
    assert.ok(s3.keywords.includes('逃离地球'));
    assert.ok(s3.keywords.includes('第三季第9关'));
    assert.ok(!s3.keywords.includes('第9关'));
    assert.match(s3.text,/时间不早了，快上车吧！/);
    assert.equal(s2.title,'第9关 · 脑筋急转弯');
    assert.ok(s2.keywords.includes('第9关'));
    const precache=read('precache-assets.js');
    assert.match(precache,/season3-lv9.html/);
    assert.match(precache,/escape-earth\.mjs/);
    assert.match(precache,/escape-earth-view\.mjs/);
    assert.match(precache,/escape-earth-net\.mjs/);
    assert.match(precache,/escape-earth-street\.mjs/);
    assert.match(precache,/escape-earth-crowd\.mjs/);
    assert.ok(s3.keywords.includes('小吃街'));
    assert.match(s3.text,/小吃街/);
    assert.match(s3.text,/算进联机人数/);
    assert.match(s3.text,/车载广播/);
    assert.doesNotMatch(s3.text,/穿宇航服的大学生/);
    assert.doesNotMatch(s3.text,/对方离开/);
    assert.ok(!s3.keywords.includes('宇航服'));
  });
});

function stubCanvas(){
  return {createCanvas:(w,h)=>({
    width:w,height:h,
    getContext(){
      const data=new Uint8ClampedArray(w*h*4);
      const wrap={
        fillStyle:'#000',strokeStyle:'#000',globalAlpha:1,lineWidth:1,
        createLinearGradient(){return '#0d3a7a';},
        fillRect(x,y,rw,rh){
          const col=parseColor(wrap.fillStyle,wrap.globalAlpha);
          for(let yy=Math.max(0,y|0);yy<Math.min(h,(y+rh)|0);yy++){
            for(let xx=Math.max(0,x|0);xx<Math.min(w,(x+rw)|0);xx++){
              const i=(yy*w+xx)*4;
              data[i]=col[0];data[i+1]=col[1];data[i+2]=col[2];data[i+3]=col[3];
            }
          }
        },
        beginPath(){this._path=null;},
        ellipse(cx,cy,rx,ry){this._path={cx,cy,rx,ry};},
        arc(cx,cy,r){this._path={cx,cy,rx:r,ry:r};},
        fill(){
          const p=this._path; if(!p)return;
          const col=parseColor(wrap.fillStyle,wrap.globalAlpha);
          for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){
            const nx=(xx-p.cx)/(p.rx||1), ny=(yy-p.cy)/(p.ry||1);
            if(nx*nx+ny*ny<=1){
              const i=(yy*w+xx)*4;
              const a=col[3]/255;
              data[i]=data[i]*(1-a)+col[0]*a;
              data[i+1]=data[i+1]*(1-a)+col[1]*a;
              data[i+2]=data[i+2]*(1-a)+col[2]*a;
              data[i+3]=Math.max(data[i+3],col[3]);
            }
          }
        },
        stroke(){},setLineDash(){},moveTo(){},lineTo(){},
        getImageData(){return {data,width:w,height:h};}
      };
      return wrap;
    }
  })};
}

function parseColor(input,alpha){
  const s=String(input||'#000');
  if(s.startsWith('#')&&s.length===7){
    return [parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16),Math.round((alpha??1)*255)];
  }
  const m=s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/);
  if(m)return [Number(m[1]),Number(m[2]),Number(m[3]),Math.round((alpha??1)*255)];
  return [0,0,0,255];
}

async function startHub(){
  const child=spawn('python3',[join(root,'tests/escape_earth_temp_hub.py')],{cwd:root});
  const port=await new Promise((resolve,reject)=>{
    let buf='';
    const timer=setTimeout(()=>reject(new Error('hub start timeout '+buf)),8000);
    child.stderr.on('data',d=>{buf+=d;});
    child.stdout.on('data',d=>{
      buf+=d;
      const n=Number(String(d).trim().split('\n')[0]);
      if(n){clearTimeout(timer);resolve(n);}
    });
    child.on('exit',code=>reject(new Error('hub exit '+code+' '+buf)));
  });
  return {port,child,base:'http://127.0.0.1:'+port};
}

async function post(base,path,body){
  const res=await fetch(base+PUBLIC_PATH+path,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body||{})
  });
  const data=await res.json().catch(()=>({}));
  return {res,data};
}

describe('escape earth public scene protocol',()=>{
  let hub;
  after(()=>{
    if(hub?.child){
      try{hub.child.kill('SIGTERM');}catch{}
    }
  });

  it('joins two real clients, syncs poses, hides self, clears on leave, and rejects bad packets',async()=>{
    hub=await startHub();
    const a=await post(hub.base,'/join',{phase:'city',x:1,y:0,z:6,yaw:0.2});
    const b=await post(hub.base,'/join',{phase:'city',x:-2,y:0,z:7,yaw:-0.1});
    assert.equal(a.data.ok,true);
    assert.equal(b.data.ok,true);
    assert.ok(a.data.playerId.startsWith('p_'));
    assert.notEqual(a.data.playerId,b.data.playerId);
    assert.equal(b.data.online,2);
    assert.ok(b.data.peers.some(p=>p.id===a.data.playerId));
    assert.ok(!b.data.peers.some(p=>p.id===b.data.playerId));
    await new Promise(r=>setTimeout(r,90));
    const sync=await post(hub.base,'/sync',{session:a.data.session,playerId:a.data.playerId,phase:'moon',x:3,y:0,z:9,yaw:1.1});
    assert.equal(sync.data.ok,true);
    const moonPeer=sync.data.peers.find(p=>p.id===b.data.playerId);
    assert.ok(moonPeer);
    assert.equal(phaseArea('moon'),AREA.moon);
    assert.notEqual(phaseArea(moonPeer.phase),AREA.moon);
    const bad=await post(hub.base,'/sync',{session:'nope',phase:'hack',x:9999});
    assert.equal(bad.res.status,401);
    const weird=await post(hub.base,'/join',{phase:'not-a-phase',x:999,y:99,z:-999});
    assert.equal(weird.data.ok,true);
    const firstPeer=weird.data.peers[0];
    if(firstPeer)assert.ok(Math.abs(firstPeer.x)<=40);
    const left=await post(hub.base,'/leave',{session:b.data.session,playerId:b.data.playerId});
    assert.equal(left.data.ok,true);
    await new Promise(r=>setTimeout(r,90));
    const after=await post(hub.base,'/sync',{session:a.data.session,playerId:a.data.playerId,phase:'moon',x:3,y:0,z:9,yaw:1.1});
    assert.ok(!after.data.peers.some(p=>p.id===b.data.playerId));
    const getRes=await fetch(hub.base+PUBLIC_PATH+'/join');
    assert.equal(getRes.status,405);
    const bloated=await fetch(hub.base+PUBLIC_PATH+'/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({x:'a'.repeat(9000)})});
    assert.equal(bloated.status,413);
    const invalid=await fetch(hub.base+PUBLIC_PATH+'/join',{method:'POST',headers:{'Content-Type':'application/json'},body:'{not-json'});
    assert.equal(invalid.status,400);
  });

  it('lets a net client auto-join, show status, and fall back to solo without fake peers',async()=>{
    const fetchImpl=async(url,opts)=>fetch(url,opts);
    let status=null,peers=null;
    const net=createEscapeNet({
      base:hub.base,
      fetchImpl,
      getPose:()=>({phase:'city',x:0,y:0,z:6,yaw:0}),
      onStatus(info){status=info;},
      onPeers(info){peers=info;},
      interval:200
    });
    await net.start();
    assert.equal(net.status(),NET_STATUS.online);
    assert.match(netStatusText(NET_STATUS.online,2,1),/已联机/);
    assert.ok(status.playerId.startsWith('p_'));
    assert.ok(!peers.peers.some(p=>p.id===status.playerId));
    await net.stop();
    assert.equal(net.status(),NET_STATUS.solo);
    const offline=createEscapeNet({
      base:'http://127.0.0.1:9',
      fetchImpl,
      getPose:()=>({phase:'city',x:0,y:0,z:6,yaw:0}),
      interval:1000
    });
    await offline.start();
    assert.equal(offline.status(),NET_STATUS.solo);
    assert.equal(offline.online(),0);
    assert.equal(offline.peers().length,0);
    await offline.stop();
  });
});

import {statSync,existsSync} from 'node:fs';
import {measureSuite, METERS, countTriangles} from '../lib/escape-earth-models.mjs';
import {ESCAPE_ASSETS, ESCAPE_ASSET_DIR} from '../lib/escape-earth-assets.mjs';

describe('escape earth realistic assets and model scale',()=>{
  it('keeps local licensed textures with documented sources and expected sizes',()=>{
    const licenses=read('assets/season3/escape-earth/LICENSES.md');
    assert.match(licenses,/NASA/);
    assert.match(licenses,/Visible Earth/);
    assert.match(licenses,/svs\.gsfc\.nasa\.gov\/4720/);
    assert.match(licenses,/CC0/);
    assert.match(licenses,/polyhaven\.com\/license/);
    assert.match(licenses,/Greg Zaal/);
    assert.match(licenses,/cloud mosaic was not obtained/i);
    const files=[
      'earth-land-shallow-topo-2048.png','moon-lroc-color-2k.jpg','dikhololo-night-1k.hdr',
      'asphalt-diff.jpg','asphalt-nor.jpg','asphalt-rough.jpg',
      'concrete-diff.jpg','wall-diff.jpg','brick-diff.jpg','metal-diff.jpg'
    ];
    let total=0;
    for(const name of files){
      const path=join(root,'assets/season3/escape-earth',name);
      assert.equal(existsSync(path),true,name);
      const n=statSync(path).size;
      assert.ok(n>20000,name+' too small');
      total+=n;
    }
    assert.ok(total<20*1024*1024);
    const earth=readFileSync(join(root,ESCAPE_ASSETS.earth));
    assert.equal(earth[0],0x89);
    const moon=readFileSync(join(root,ESCAPE_ASSETS.moon));
    assert.equal(moon[0],0xff);
    assert.equal(moon[1],0xd8);
    // JPEG SOF size 2048x1024 for moon
    let i=2,w=0,h=0;
    while(i<moon.length-8){
      if(moon[i]!==0xff){i+=1;continue;}
      const m=moon[i+1];
      if(m===0xd8||m===0xd9||(m>=0xd0&&m<=0xd7)||m===0x01){i+=2;continue;}
      const se=moon.readUInt16BE(i+2);
      if(m===0xc0||m===0xc1||m===0xc2){h=moon.readUInt16BE(i+5);w=moon.readUInt16BE(i+7);break;}
      i+=2+se;
    }
    assert.equal(w,2048);assert.equal(h,1024);
  });

  it('builds human, train, hover car and shops at real-world metres within budget',()=>{
    const {metrics}=measureSuite(THREE);
    assert.equal(metrics.unitMeters,1);
    assert.ok(metrics.human.size.y>1.55 && metrics.human.size.y<2.15, 'human height '+metrics.human.size.y);
    assert.ok(metrics.human.min.y>-0.15 && metrics.human.min.y<0.2, 'feet '+metrics.human.min.y);
    assert.ok(metrics.train.size.z>20 && metrics.train.size.z<28, 'train length '+metrics.train.size.z);
    assert.ok(metrics.train.size.x>2.4 && metrics.train.size.x<4, 'train width '+metrics.train.size.x);
    assert.ok(metrics.car.size.z>1.4 && metrics.car.size.z<2.4, 'car width '+metrics.car.size.z);
    assert.ok(metrics.car.size.x>3.5 && metrics.car.size.x<5.5, 'car length '+metrics.car.size.x);
    assert.equal(metrics.hoverGap,0.46);
    assert.equal(metrics.goods,5);
    assert.ok(metrics.triangles>3000 && metrics.triangles<180000, 'triangles '+metrics.triangles);
    assert.equal(metrics.cameraNear,0.08);
    assert.equal(metrics.cameraFar,400);
    const cam=new THREE.PerspectiveCamera();
    fitCameraForEscape(cam,390,844,PHASE.city);
    assert.equal(cam.near,0.08);
    assert.equal(cam.far,400);
  });

  it('precache and page reference the new local maps without inventing rooms',()=>{
    const precache=read('precache-assets.js');
    assert.match(precache,/earth-land-shallow-topo-2048\.png/);
    assert.match(precache,/moon-lroc-color-2k\.jpg/);
    assert.match(precache,/RGBELoader\.js/);
    assert.match(precache,/escape-earth-models\.mjs/);
    const html=read('season3-lv9.html');
    assert.match(html,/escape-20261120b/);
    assert.match(html,/NASA/);
    assert.match(html,/不是照片级真实/);
    const js=read('season3-lv9.js');
    assert.match(js,/loadEscapeTextures/);
    assert.match(js,/RGBELoader/);
  });
});

import {createMoonStreet, queueInLane} from '../lib/escape-earth-street.mjs';

function goMoon(ctrl){
  toInvite(ctrl);
  ctrl.game.accept();
  ctrl.add(TIMING.board);
  const moon=ctrl.add(TIMING.voyage);
  assert.equal(moon.phase,PHASE.moon);
  return moon;
}

describe('escape earth moon scale and snack street',()=>{
  it('makes the voyage moon grow to a large on-axis disc, not a tiny off-center ball',()=>{
    const start=voyageBody(0,'moon');
    const end=voyageBody(1,'moon');
    const mid=voyageBody(0.5,'moon');
    assert.ok(start.angularDeg>8 && start.angularDeg<16, 'start angle '+start.angularDeg);
    assert.ok(end.angularDeg>55, 'end angle '+end.angularDeg);
    assert.ok(end.angularDeg>start.angularDeg*5, 'growth '+start.angularDeg+' -> '+end.angularDeg);
    assert.ok(mid.angularDeg>start.angularDeg && mid.angularDeg<end.angularDeg);
    assert.ok(Math.abs(end.x)<0.2, 'end should stay on the look axis, x='+end.x);
    assert.ok(end.distance<start.distance);
    const earthStart=voyageBody(0,'earth');
    const earthEnd=voyageBody(1,'earth');
    assert.ok(earthEnd.angularDeg<earthStart.angularDeg);
    assert.ok(earthEnd.distance>earthStart.distance);
    const view=read('lib/escape-earth-view.mjs');
    assert.match(view,/voyageBody/);
    assert.match(view,/sky-earth/);
    assert.doesNotMatch(view,/moonRoot\.add\(skyMoon\)/);
    assert.match(view,/RepeatWrapping/);
    assert.match(view,/groundSize/);
    assert.equal(STREET.groundSize,560);
    assert.ok(STREET.groundSize>=400);
  });

  it('keeps moon walking inside the public-scene pose clamp with a wide district and stall collision',()=>{
    assert.equal(WALK_LIMIT.moon,36);
    assert.ok(WALK_LIMIT.moon<NET_POSE_LIMIT);
    const ctrl=clockGame();
    goMoon(ctrl);
    const spawn=ctrl.game.snapshot().pose;
    assert.equal(spawn.x,MOON_SPAWN.x);
    assert.equal(spawn.z,MOON_SPAWN.z);
    ctrl.game.setLook(0,0);
    ctrl.game.move(0,-1,20);
    const far=ctrl.game.snapshot();
    assert.equal(far.pose.z,WALK_LIMIT.moon);
    assert.ok(Math.abs(far.pose.z)<NET_POSE_LIMIT);
    ctrl.game.move(1,0,20);
    const edge=ctrl.game.snapshot();
    assert.equal(edge.pose.x,WALK_LIMIT.moon);
    const stall=STREET_LAYOUT[0];
    const box=stallBox(stall);
    assert.equal(moonBlocked(box.x,box.z),true);
    assert.equal(moonBlocked(0,0),false);
    const before={x:0,z:0};
    // place beside a stall and try to walk into it
    ctrl.game.restart();
    goMoon(ctrl);
    // inject by moving along the open lane, then sideways
    const sideCtrl=clockGame();
    goMoon(sideCtrl);
    sideCtrl.game.setLook(0,0);
    const targetZ=stall.z;
    for(let i=0;i<40;i++){
      const z=sideCtrl.game.snapshot().pose.z;
      if(Math.abs(z-targetZ)<0.35)break;
      const dz=z<targetZ?-1:1;
      sideCtrl.game.move(0,dz,Math.min(0.15,Math.abs(z-targetZ)/4.6));
    }
    const atZ=sideCtrl.game.snapshot().pose.z;
    assert.ok(Math.abs(atZ-targetZ)<1.2,'reach stall z '+atZ);
    for(let i=0;i<24;i++)sideCtrl.game.move(stall.x>0?1:-1,0,0.2);
    const hit=sideCtrl.game.snapshot().pose;
    assert.ok(!moonBlocked(hit.x,hit.z));
    assert.ok(Math.abs(hit.x)<Math.abs(stall.x),'should stop before stall x='+stall.x+' got '+hit.x);
  });

  it('extends moon and voyage camera far plane and keeps street targets framed',()=>{
    const moonCam=new THREE.PerspectiveCamera();
    fitCameraForEscape(moonCam,390,844,PHASE.moon);
    assert.equal(moonCam.near,0.08);
    assert.ok(moonCam.far>=600, moonCam.far);
    const voyageCam=new THREE.PerspectiveCamera();
    fitCameraForEscape(voyageCam,844,390,PHASE.voyage);
    assert.ok(voyageCam.far>=600);
    const vis=allTargetsVisible(moonCam,390,844,PHASE.moon);
    assert.equal(vis.ok,true, JSON.stringify(vis.hits));
  });

  it('builds a two-sided snack street with moving NPCs that are not online players',()=>{
    const root=new THREE.Group();
    const api=createMoonStreet(THREE,root,{});
    const m=api.metrics();
    assert.ok(m.stalls>=8, 'stalls '+m.stalls);
    assert.equal(m.stalls,STALLS.length);
    assert.ok(m.vendors>=8);
    assert.ok(m.customers>=6);
    assert.ok(m.walkers>=6);
    assert.equal(queueInLane(api),false);
    const xs=new Set(STREET_LAYOUT.map(s=>Math.sign(s.x)));
    assert.deepEqual([...xs].sort(),[-1,1]);
    const kinds=new Set(STALLS.map(s=>s.kind));
    for(const need of ['noodles','skewer','baozi','soda','sweet'])assert.ok(kinds.has(need),need);
    api.walkers.forEach(w=>assert.equal(w.userData.online,false));
    api.vendors.forEach(v=>{
      assert.equal(v.userData.role,'vendor');
      assert.equal(v.userData.online,false);
    });
    api.queues.forEach(q=>{
      assert.equal(q.userData.role,'customer');
      assert.equal(q.userData.online,false);
      assert.ok(q.position.x<=STREET.laneMinX-0.2||q.position.x>=STREET.laneMaxX+0.2, 'queue in lane '+q.position.x);
    });
    const before=api.walkers.map(w=>w.position.z);
    api.setActive(true);
    api.tick(0.8,{x:0,z:0});
    const after=api.walkers.map(w=>w.position.z);
    assert.ok(after.some((z,i)=>Math.abs(z-before[i])>0.05), 'walkers should move');
    api.reset();
    api.setActive(false);
    assert.equal(api.root.visible,false);
    api.tick(1,{x:0,z:0});
    const frozen=api.walkers.map(w=>w.position.z);
    api.tick(1,{x:0,z:0});
    api.walkers.forEach((w,i)=>assert.equal(w.position.z,frozen[i]));
    for(const carLane of [STREET.carLaneX, STREET.carLaneMinX+0.5, STREET.carLaneMaxX-0.5]){
      assert.ok(carLane>STREET.laneMaxX+4);
      STREET_LAYOUT.forEach(s=>assert.ok(Math.abs(carLane-s.x)>4,'car overlaps stall'));
    }
    assert.ok(m.triangles<220000, 'street triangles '+m.triangles);
  });

  it('sells stall snacks with virtual coins, stock and a sold-out lock, without forcing a full set',()=>{
    assert.ok(totalStallCost()+totalShopCost()>START_COINS);
    const ctrl=clockGame();
    goMoon(ctrl);
    const start=ctrl.game.snapshot();
    assert.equal(start.stalls.length,STALLS.length);
    const noodles=ctrl.game.buy('noodles');
    assert.equal(noodles.ok,true);
    assert.equal(noodles.state.coins,START_COINS-18);
    assert.equal(noodles.state.stalls.find(s=>s.id==='noodles').left,5);
    assert.equal(ctrl.game.buy('skewer').ok,true);
    assert.equal(ctrl.game.buy('baozi').ok,true);
    let left=ctrl.game.snapshot().stalls.find(s=>s.id==='soda').left;
    while(left>0){
      const r=ctrl.game.buy('soda');
      assert.equal(r.ok,true);
      left=r.state.stalls.find(s=>s.id==='soda').left;
    }
    const locked=ctrl.game.buy('soda');
    assert.equal(locked.ok,false);
    assert.equal(locked.reason,'no-stock');
    const poor=ctrl.game.snapshot();
    assert.ok(poor.coins>=0);
    assert.ok(poor.bag.length>=6);
    const bought=new Set(poor.bag.map(i=>i.id));
    assert.ok(bought.size<SHOP.length+STALLS.length);
    const again=ctrl.game.restart();
    assert.deepEqual(again.state.sold,{});
    assert.equal(again.state.bag.length,0);
    assert.equal(again.state.coins,START_COINS);
  });
});
