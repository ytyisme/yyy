import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe,it} from 'node:test';
import * as THREE from '../lib/three.module.js';
import {
  EARTH_SKY, ESCAPE_BUILD_ID, LOOK_PITCH_LIMIT, OVERLOOK, PHASE, VOYAGE_LAYOUT,
  clampLookPitch, createEscapeGame, earthFacingYaw
} from '../lib/escape-earth.mjs';
import {allTargetsVisible, applyWalkCamera, fitCameraForEscape} from '../lib/escape-earth-camera.mjs';
import {createEscapeInput} from '../lib/escape-earth-input.mjs';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(join(root,p),'utf8');
const toDeg=r=>r*180/Math.PI;

describe('escape earth free look-up',()=>{
  it('keeps only a near-vertical singularity guard, not the old 0.85 cap',()=>{
    assert.equal(ESCAPE_BUILD_ID,'escape-20261120b');
    assert.equal(clampLookPitch(0.85),0.85);
    assert.equal(clampLookPitch(-1.2),-1.2);
    assert.ok(LOOK_PITCH_LIMIT>1.5 && LOOK_PITCH_LIMIT<Math.PI/2);
    assert.ok(toDeg(LOOK_PITCH_LIMIT)>88);
    assert.equal(clampLookPitch(Math.PI/2),LOOK_PITCH_LIMIT);
    assert.equal(clampLookPitch(-Math.PI/2),-LOOK_PITCH_LIMIT);
    assert.equal(clampLookPitch(NaN),0);
    assert.equal(clampLookPitch(Infinity),LOOK_PITCH_LIMIT);
    assert.equal(clampLookPitch(-Infinity),-LOOK_PITCH_LIMIT);
    const game=createEscapeGame();
    game.start();
    assert.equal(game.setLook(0,0.85).look.pitch,0.85);
    assert.equal(game.setLook(0,1.5).look.pitch,1.5);
    assert.equal(game.setLook(0,2).look.pitch,LOOK_PITCH_LIMIT);
    assert.equal(game.setLook(1,NaN).look.pitch,0);
    assert.equal(game.setLook(NaN,0.2).look.yaw,0);
    const inputSrc=read('lib/escape-earth-input.mjs');
    assert.match(inputSrc,/clampLookPitch/);
    assert.doesNotMatch(inputSrc,/Math\.max\(-1\.2,\s*Math\.min\(0\.85/);
    const stateSrc=read('lib/escape-earth.mjs');
    assert.doesNotMatch(stateSrc,/Math\.max\(-1\.2,\s*Math\.min\(0\.85/);
  });

  it('aims the walk camera along pitch so looking up reaches nearly straight up and can frame Earth',()=>{
    const pose={x:OVERLOOK.x,y:0,z:OVERLOOK.z};
    const yaw=earthFacingYaw(pose.x,pose.z);
    const cam=new THREE.PerspectiveCamera();
    fitCameraForEscape(cam,390,844,PHASE.moon);
    applyWalkCamera(cam,pose,{yaw,pitch:LOOK_PITCH_LIMIT},PHASE.moon);
    cam.updateMatrixWorld(true);
    const fwd=new THREE.Vector3();
    cam.getWorldDirection(fwd);
    const elev=Math.asin(Math.max(-1,Math.min(1,fwd.y)));
    assert.ok(elev>1.5,'max elev '+elev);
    assert.ok(Math.abs(elev-LOOK_PITCH_LIMIT)<1e-5);
    const dx=EARTH_SKY.x-pose.x, dy=EARTH_SKY.y-2.65, dz=EARTH_SKY.z-pose.z;
    const earthElev=Math.atan2(dy,Math.hypot(dx,dz));
    applyWalkCamera(cam,pose,{yaw,pitch:earthElev},PHASE.moon);
    cam.updateMatrixWorld(true);
    const ndc=new THREE.Vector3(EARTH_SKY.x,EARTH_SKY.y,EARTH_SKY.z).project(cam);
    assert.ok(Math.abs(ndc.x)<0.25 && Math.abs(ndc.y)<0.35 && ndc.z>=-1 && ndc.z<=1, JSON.stringify(ndc));
    applyWalkCamera(cam,pose,{yaw:1.2,pitch:0.4},PHASE.voyage);
    assert.equal(cam.position.x,VOYAGE_LAYOUT.cam.x);
    assert.equal(cam.position.y,VOYAGE_LAYOUT.cam.y);
    assert.equal(cam.position.z,VOYAGE_LAYOUT.cam.z);
    for(const [w,h,phase] of [[390,844,PHASE.city],[844,390,PHASE.city],[390,844,PHASE.voyage],[390,844,PHASE.moon],[1280,720,PHASE.moon]]){
      const vis=allTargetsVisible(new THREE.PerspectiveCamera(),w,h,phase);
      assert.equal(vis.ok,true,`phase ${phase} ${w}x${h}`);
    }
  });

  it('lets pointer drag accumulate up to the vertical guard without NaN, and keeps walk yaw',()=>{
    const winEv={};
    const tEv={};
    const prev=globalThis.window;
    globalThis.window={
      addEventListener(type,fn){(winEv[type]||(winEv[type]=[])).push(fn);},
      removeEventListener(type,fn){winEv[type]=(winEv[type]||[]).filter(f=>f!==fn);}
    };
    try{
      const target={
        addEventListener(type,fn){(tEv[type]||(tEv[type]=[])).push(fn);},
        removeEventListener(){},
        setPointerCapture(){}
      };
      const input=createEscapeInput(target);
      assert.equal(input.look.pitch,-0.12);
      tEv.pointerdown[0]({clientX:10,clientY:10,pointerId:1,target:{}});
      for(let i=0;i<400;i++)winEv.pointermove[0]({clientX:10,clientY:10-(i+1)*12,buttons:1});
      assert.equal(input.look.pitch,LOOK_PITCH_LIMIT);
      assert.equal(Number.isFinite(input.look.pitch),true);
      tEv.pointerdown[0]({clientX:10,clientY:10,pointerId:1,target:{}});
      for(let i=0;i<400;i++)winEv.pointermove[0]({clientX:10,clientY:10+(i+1)*12,buttons:1});
      assert.equal(input.look.pitch,-LOOK_PITCH_LIMIT);
      assert.equal(Number.isFinite(input.look.yaw),true);
      input.dispose();
      const game=createEscapeGame();
      game.start();
      game.setLook(0.6,1.2);
      const before=game.snapshot().pose;
      game.move(0,-1,0.5);
      const after=game.snapshot().pose;
      assert.ok(after.z>before.z);
    }finally{
      if(prev===undefined)delete globalThis.window;
      else globalThis.window=prev;
    }
  });
});
