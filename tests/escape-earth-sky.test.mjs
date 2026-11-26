import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe,it} from 'node:test';
import * as THREE from '../lib/three.module.js';
import {
  BROADCAST_LINE, CROWD_COUNT, CROWD_POSES, EARTH_SKY, ESCAPE_BUILD_ID, HINT, HUG_CAPTION, LINE,
  OVERLOOK, PHASE, SKY_EVENT, SKY_TIMING, TIMING,
  createEscapeGame, earthFacingYaw, facingEarthAmount, nearOverlook, poseCountsOk
} from '../lib/escape-earth.mjs';
import {buildCrowdLayout, crowdCountsFromLayout, createEarthCrowd, inOverlookPath} from '../lib/escape-earth-crowd.mjs';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(join(root,p),'utf8');

function clockGame(){
  let t=0;
  const game=createEscapeGame({now:()=>t});
  return {game, set(v){t=v;return game.tick();}, add(v){t+=v;return game.tick();}};
}

function toInvite(ctrl){
  ctrl.game.start();
  let snap=ctrl.add(1.6);
  assert.equal(snap.phase,PHASE.night);
  snap=ctrl.add(TIMING.night);
  assert.equal(snap.phase,PHASE.track);
  snap=ctrl.add(TIMING.track);
  assert.equal(snap.phase,PHASE.train);
  snap=ctrl.add(TIMING.train);
  assert.equal(snap.phase,PHASE.invite);
  return snap;
}

describe('escape earth overlook crowd and sky event',()=>{
  it('places exactly 50 adult spectators with mixed poses, facing Earth, hugs paired, and a clear walkway',()=>{
    assert.equal(ESCAPE_BUILD_ID,'escape-20261120b');
    assert.equal(CROWD_COUNT,50);
    assert.equal(poseCountsOk(),true);
    const layout=buildCrowdLayout();
    const counts=crowdCountsFromLayout(layout);
    assert.equal(layout.count,50);
    assert.equal(counts.point,CROWD_POSES.point);
    assert.equal(counts.gasp,CROWD_POSES.gasp);
    assert.equal(counts.photo,CROWD_POSES.photo);
    assert.equal(counts.hug,CROWD_POSES.hug);
    assert.equal(counts.point+counts.gasp+counts.photo+counts.hug,50);
    assert.equal(layout.slots.filter(s=>inOverlookPath(s.x,s.z)).length,0);
    for(const s of layout.slots){
      if(s.kind==='hugA'||s.kind==='hugB')continue;
      const dx=EARTH_SKY.x-s.x, dz=EARTH_SKY.z-s.z;
      const dot=(Math.sin(s.yaw)*dx+Math.cos(s.yaw)*dz)/Math.hypot(dx,dz);
      assert.ok(dot>0.85,'facing '+s.kind+' '+dot);
      assert.ok(s.scale>=0.92&&s.scale<=1.12);
    }
    const hugs=layout.slots.filter(s=>s.pair>=0);
    assert.equal(hugs.length,4);
    const groups=new Map();
    hugs.forEach(s=>{const a=groups.get(s.pair)||[];a.push(s);groups.set(s.pair,a);});
    assert.equal(groups.size,2);
    for(const arr of groups.values()){
      assert.equal(arr.length,2);
      const d=Math.hypot(arr[0].x-arr[1].x,arr[0].z-arr[1].z);
      assert.ok(d>0.3&&d<0.7,'hug separation '+d);
    }
    const root=new THREE.Group();
    const crowd=createEarthCrowd(THREE,root,{});
    const m=crowd.metrics();
    assert.equal(m.count,50);
    assert.equal(m.onlineFlags,0);
    assert.equal(m.pathHits,0);
    assert.equal(m.counts.point+m.counts.gasp+m.counts.photo+m.counts.hug,50);
    crowd.people.forEach(p=>{
      assert.equal(p.userData.online,false);
      assert.equal(p.userData.role,'spectator');
    });
    const g0=crowd.people[0].userData.head.children[0]&&crowd.people[0].userData.head.children[0].geometry;
    const g1=crowd.people[8].userData.head.children[0]&&crowd.people[8].userData.head.children[0].geometry;
    if(g0&&g1)assert.equal(g0,g1);
    assert.ok(m.triangles<180000,'crowd triangles '+m.triangles);
    crowd.setActive(true);
    crowd.tick(0.5,{x:OVERLOOK.x,z:OVERLOOK.z});
    crowd.reset();
    crowd.setActive(false);
  });

  it('starts the sky event only after the player can see the overlook, covers Earth with lava, then destroys the sphere once',()=>{
    const ctrl=clockGame();
    toInvite(ctrl);
    ctrl.game.accept();
    ctrl.add(TIMING.board);
    const moon=ctrl.add(TIMING.voyage);
    assert.equal(moon.phase,PHASE.moon);
    assert.equal(moon.skyEvent,SKY_EVENT.idle);
    assert.equal(nearOverlook(moon.pose),false);
    const still=ctrl.add(8);
    assert.equal(still.skyEvent,SKY_EVENT.idle);
    for(let i=0;i<40;i++){
      const p=ctrl.game.snapshot().pose;
      if(nearOverlook(p))break;
      const dx=OVERLOOK.x-p.x, dz=OVERLOOK.z-p.z;
      const len=Math.hypot(dx,dz)||1;
      ctrl.game.setLook(0,0);
      ctrl.game.move(dx/len, -dz/len, 0.25);
    }
    let snap=ctrl.game.snapshot();
    assert.equal(nearOverlook(snap.pose),true,'should reach plaza at '+JSON.stringify(snap.pose));
    ctrl.game.setLook(earthFacingYaw(snap.pose.x,snap.pose.z),-0.2);
    snap=ctrl.add(0.05);
    assert.ok(facingEarthAmount(snap.pose,snap.look)>0.18);
    snap=ctrl.add(0.2);
    assert.equal(snap.skyEvent,SKY_EVENT.watch);
    assert.equal(snap.caption,HUG_CAPTION);
    const during=ctrl.add(Math.max(0.05,SKY_TIMING.watch-snap.skyEventT-0.05));
    assert.equal(during.skyEvent,SKY_EVENT.watch);
    const lava=ctrl.add(0.2);
    assert.equal(lava.skyEvent,SKY_EVENT.lava);
    const stillLava=ctrl.add(Math.max(0.05,SKY_TIMING.lava-lava.skyEventT-0.05));
    assert.equal(stillLava.skyEvent,SKY_EVENT.lava);
    const boom=ctrl.add(0.2);
    assert.equal(boom.skyEvent,SKY_EVENT.explode);
    const done=ctrl.add(SKY_TIMING.explode);
    assert.equal(done.skyEvent,SKY_EVENT.done);
    assert.equal(done.phase,PHASE.moon);
    assert.ok(!done.finished);
    assert.equal(ctrl.game.buy('baozi').ok,true);
    const later=ctrl.add(2);
    assert.equal(later.skyEvent,SKY_EVENT.done);
    const again=ctrl.game.restart();
    assert.equal(again.state.skyEvent,SKY_EVENT.idle);
    assert.equal(again.state.caption,'');
    assert.equal(again.state.phase,PHASE.city);
  });

  it('keeps the earth refuse branch independent and does not render a train astronaut',()=>{
    const ctrl=clockGame();
    toInvite(ctrl);
    assert.equal(ctrl.game.snapshot().canChoose,true);
    assert.equal(ctrl.game.refuse().ok,true);
    assert.equal(ctrl.add(9.99).phase,PHASE.refuse);
    const gone=ctrl.add(0.01);
    assert.equal(gone.phase,PHASE.quake);
    assert.equal(gone.studentGone,true);
    assert.equal(ctrl.add(TIMING.quake).phase,PHASE.lava);
    const view=read('lib/escape-earth-view.mjs');
    assert.doesNotMatch(view,/name:"student"/);
    assert.match(view,/broadcast/i);
    assert.match(HINT.invite,/车载广播/);
    assert.doesNotMatch(HINT.invite,/大学生/);
    assert.doesNotMatch(HINT.refuse,/对方离开/);
    assert.equal(LINE,'时间不早了，快上车吧！');
    assert.equal(BROADCAST_LINE,'车载广播：时间不早了，快上车吧！');
  });
});
