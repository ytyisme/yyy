import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../lib/three.module.js';
import {DEFAULT_LAYOUT, handleFaucetClick, planFaucetClick, applyFaucetClick, flushPendingFaucetTick, createWashGame, WATER_RIM, faucetButtonLabel} from '../lib/wash-berries.mjs';
import {
  applyFittedCamera,
  computeFaucetStream,
  placeStreamMesh,
  fitCameraForWashScene,
  STREAM_APPEARANCE,
  BASIN_WATER_APPEARANCE,
  inNdcView,
  STREAM_TOP_NDC_Y
} from '../lib/wash-berries-stream.mjs';
import fs from 'node:fs';

const PROP_POINTS={
  dirtyCenter:[DEFAULT_LAYOUT.dirty.x,0.26,DEFAULT_LAYOUT.dirty.z],
  dirtyLeft:[DEFAULT_LAYOUT.dirty.x-DEFAULT_LAYOUT.dirty.radius,0.26,DEFAULT_LAYOUT.dirty.z],
  dirtyRight:[DEFAULT_LAYOUT.dirty.x+DEFAULT_LAYOUT.dirty.radius,0.26,DEFAULT_LAYOUT.dirty.z],
  dirtyRim:[DEFAULT_LAYOUT.dirty.x,DEFAULT_LAYOUT.dirty.height,DEFAULT_LAYOUT.dirty.z],
  cleanCenter:[DEFAULT_LAYOUT.clean.x,0.26,DEFAULT_LAYOUT.clean.z],
  cleanRight:[DEFAULT_LAYOUT.clean.x+DEFAULT_LAYOUT.clean.radius,0.26,DEFAULT_LAYOUT.clean.z],
  brushHome:[DEFAULT_LAYOUT.dirty.x,0.12,DEFAULT_LAYOUT.dirty.z+DEFAULT_LAYOUT.dirty.radius+0.16]
};

function cameraFor(aspect,orbitYaw=0){
  const camera=new THREE.PerspectiveCamera(42,aspect,0.1,50);
  applyFittedCamera(camera,aspect,orbitYaw);
  return camera;
}

function project(camera,xyz){
  return new THREE.Vector3(...xyz).project(camera);
}

test('fitted camera keeps both basins and the brush inside the view on portrait and landscape',()=>{
  for(const aspect of [9/16,0.75,1,16/9]){
    const camera=cameraFor(aspect);
    for(const [name,p] of Object.entries(PROP_POINTS)){
      const ndc=project(camera,p);
      assert.equal(inNdcView(ndc,0.95),true,`${name} off screen at aspect ${aspect}: ${ndc.toArray()}`);
    }
  }
});

test('current faucet stream is a 3D column from the visible viewport top into the dirty basin',()=>{
  for(const aspect of [9/16,0.75,1,16/9]){
    const camera=cameraFor(aspect);
    const stream=computeFaucetStream(camera,DEFAULT_LAYOUT,0);
    assert.ok(stream.length>=0.8,`stream too short at aspect ${aspect}: ${stream.length}`);
    assert.equal(inNdcView(stream.topNdc,1),true,`stream top off screen at ${aspect}: ${stream.topNdc.toArray()}`);
    assert.ok(stream.topNdc.y>=0.9,`stream top is not at the viewport top at ${aspect}: y=${stream.topNdc.y}`);
    assert.equal(inNdcView(stream.midNdc,1),true,`stream mid off screen at ${aspect}: ${stream.midNdc.toArray()}`);
    assert.equal(inNdcView(stream.bottomNdc,1),true,`stream bottom off screen at ${aspect}: ${stream.bottomNdc.toArray()}`);
    assert.ok(Math.abs(stream.bottom.x-DEFAULT_LAYOUT.dirty.x)<1e-6);
    assert.ok(Math.abs(stream.bottom.z-DEFAULT_LAYOUT.dirty.z)<1e-6);
    // The old unproject-at-basin-depth path put the portrait stream at NDC x < -1.
    assert.ok(Math.abs(stream.midNdc.x)<=0.95,`stream mid x off screen at ${aspect}: ${stream.midNdc.x}`);

    const mesh=new THREE.Object3D();
    placeStreamMesh(mesh,stream);
    mesh.updateMatrixWorld(true);
    const topEnd=new THREE.Vector3(0,0.5,0).applyMatrix4(mesh.matrixWorld);
    const bottomEnd=new THREE.Vector3(0,-0.5,0).applyMatrix4(mesh.matrixWorld);
    const span=Math.min(topEnd.distanceTo(stream.top),topEnd.distanceTo(stream.bottom));
    const span2=Math.min(bottomEnd.distanceTo(stream.top),bottomEnd.distanceTo(stream.bottom));
    assert.ok(span<0.05,`cylinder end missed stream top/bottom: ${span}`);
    assert.ok(span2<0.05,`cylinder other end missed stream top/bottom: ${span2}`);
  }
});

test('the legacy camera and unproject stream would miss the portrait viewport (documents the bug)',()=>{
  const camera=new THREE.PerspectiveCamera(42,9/16,0.1,30);
  camera.position.set(0,2.35,3.35);
  camera.lookAt(0,0.15,0.15);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  const basinTop=new THREE.Vector3(DEFAULT_LAYOUT.dirty.x,DEFAULT_LAYOUT.dirty.y+DEFAULT_LAYOUT.dirty.height,DEFAULT_LAYOUT.dirty.z);
  const basinNdc=basinTop.clone().project(camera);
  const top=new THREE.Vector3(basinNdc.x,0.96,basinNdc.z).unproject(camera);
  const topNdc=top.clone().project(camera);
  const dirtyCenter=project(camera,PROP_POINTS.dirtyCenter);
  // This is the failure mode users hit on a tall/narrow window: the left basin and the stream are off the left edge.
  assert.ok(dirtyCenter.x<-1 || topNdc.x<-1, 'expected the old framing to put the dirty basin or stream off-screen in portrait');
});

test('stream and basin water are opaque enough to see against the sky and do not use transmission',()=>{
  assert.ok(STREAM_APPEARANCE.opacity>=0.8);
  assert.equal(STREAM_APPEARANCE.transmission,0);
  assert.equal(STREAM_APPEARANCE.depthWrite,false);
  assert.ok(STREAM_APPEARANCE.renderOrder>=5);
  assert.ok(STREAM_APPEARANCE.radiusBottom>=0.08);
  assert.ok(BASIN_WATER_APPEARANCE.opacity>=0.5);
  assert.equal(BASIN_WATER_APPEARANCE.transmission,0);
  // Avoid the old pale 0xb9e7ff / 0.55 look that disappeared on #eef6fb.
  assert.notEqual(STREAM_APPEARANCE.color,0xb9e7ff);
});

test('turning the faucet on raises water to a cap and turning it off stops the rise immediately',()=>{
  const game=createWashGame();
  const started=handleFaucetClick({introOpen:false,faucetOn:false});
  assert.equal(started.toggle,true);
  assert.equal(started.faucetOn,true);
  game.setFaucet(started.faucetOn);
  game.tickWater(20);
  const full=game.snapshot();
  assert.equal(full.waterLevel,WATER_RIM);
  assert.equal(full.overflowing,true);
  const stopped=handleFaucetClick({introOpen:false,faucetOn:true});
  assert.equal(stopped.faucetOn,false);
  game.setFaucet(stopped.faucetOn);
  const level=game.snapshot().waterLevel;
  game.tickWater(5);
  const after=game.snapshot();
  assert.equal(after.faucetOn,false);
  assert.equal(after.overflowing,false);
  assert.equal(after.waterLevel,level);
});

test('faucet clicks during the intro start the round and turn the water on',()=>{
  const game=createWashGame();
  const decision=handleFaucetClick({introOpen:true,faucetOn:false});
  assert.equal(decision.toggle,true);
  assert.equal(decision.startRound,true);
  assert.equal(decision.faucetOn,true);
  assert.equal(decision.label,'水龙头：开');
  assert.equal(decision.pressed,true);
});

test('header sits above the intro overlay so the faucet can actually be clicked',()=>{
  const css=fs.readFileSync(new URL('../season3-lv5.css',import.meta.url),'utf8');
  const header=css.match(/header\{[^}]*z-index:(\d+)/);
  const overlay=css.match(/\.overlay\{[^}]*z-index:(\d+)/);
  assert.ok(header&&overlay);
  assert.ok(Number(header[1])>Number(overlay[1]), `header z-index ${header[1]} should be above overlay ${overlay[1]}`);
  const page=fs.readFileSync(new URL('../season3-lv5.js',import.meta.url),'utf8');
  assert.match(page,/planFaucetClick/);
  assert.match(page,/view\.tick\(0,state\)/);
  assert.match(page,/startRound\(\{faucetOn:true\}\)/);
});
