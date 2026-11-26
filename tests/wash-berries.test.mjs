import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  GOOD_COUNT,
  BAD_COUNT,
  TOTAL_BERRIES,
  WASH_COMPLETE,
  WATER_RIM,
  DEFAULT_LAYOUT,
  BRUSH_HOLD_ORIGIN_Y,
  BRUSH_TIP_LOCAL_Y,
  countsOf,
  createWashGame,
  createPressTracker,
  dropTargetFromPoint,
  packBerryPositions,
  brushTipFromOrigin,
  brushTouchesBerry
} from '../lib/wash-berries.mjs';

function berries(game){return game.snapshot().berries;}

function wash(game,id){
  game.markWet(id,{inWater:true});
  return game.scrubBerry(id,WASH_COMPLETE,{contact:true,inWater:true});
}

test('new game has exactly 30 ordinary strawberries and no bad fruit',()=>{
  const game=createWashGame();
  const counts=game.counts();
  assert.equal(TOTAL_BERRIES,30);
  assert.equal(GOOD_COUNT,30);
  assert.equal(BAD_COUNT,0);
  assert.equal(counts.total,30);
  assert.equal(counts.good,30);
  assert.equal(counts.bad,0);
  assert.equal(counts.inDirtyBasin,30);
  assert.ok(berries(game).every(item=>item.kind==='good'&&item.dirty&&!item.washed));
  assert.equal(DEFAULT_LAYOUT.trash,undefined);
});

test('brush without water does not wash; water plus actual contact does, and every berry can become clean',()=>{
  const game=createWashGame();
  const first=berries(game)[0];
  const dry=game.scrubBerry(first.id,1,{contact:true,inWater:false,underStream:false});
  assert.equal(dry.ok,false);
  assert.equal(dry.reason,'needs-water');
  assert.equal(berries(game).find(item=>item.id===first.id).washed,false);
  const noTouch=game.scrubBerry(first.id,1,{contact:false,inWater:true});
  assert.equal(noTouch.ok,false);
  assert.equal(noTouch.reason,'no-contact');
  const mid=game.scrubBerry(first.id,0.4,{contact:true,inWater:true});
  assert.equal(mid.ok,true);
  const progress=berries(game).find(item=>item.id===first.id).washProgress;
  assert.ok(progress>0&&progress<1);
  assert.equal(berries(game).find(item=>item.id===first.id).washed,false);
  const done=game.scrubBerry(first.id,1,{contact:true,inWater:true});
  assert.equal(done.ok,true);
  assert.equal(done.washed,true);
  const ripe=berries(game).find(item=>item.id===first.id);
  assert.equal(ripe.washed,true);
  assert.equal(ripe.dirty,false);
  assert.equal(ripe.kind,'good');
});

test('a brush held at the play height can actually reach packed berries in the dirty basin',()=>{
  const spots=packBerryPositions();
  assert.equal(spots.length,30);
  let reachable=0;
  for(const berry of spots){
    const origin={x:berry.x,y:BRUSH_HOLD_ORIGIN_Y,z:berry.z};
    const tip=brushTipFromOrigin(origin,0,BRUSH_TIP_LOCAL_Y,0.2);
    if(brushTouchesBerry(tip,berry))reachable++;
  }
  assert.equal(reachable,30,'every packed berry must be reachable by the brush tip');
  const lowest=spots.reduce((a,b)=>a.y<=b.y?a:b);
  const oldHighTip=brushTipFromOrigin({x:lowest.x,y:0.9,z:lowest.z},0,BRUSH_TIP_LOCAL_Y,0);
  assert.equal(brushTouchesBerry(oldHighTip,lowest),false,'the old y=0.9 hold plane must not be treated as a working reach');
});

test('faucet fills to a rim cap, overflows only while on, and stops rising when turned off',()=>{
  const game=createWashGame();
  game.setFaucet(true);
  game.tickWater(2);
  const mid=game.snapshot();
  assert.ok(mid.waterLevel>0&&mid.waterLevel<WATER_RIM);
  assert.equal(mid.overflowing,false);
  game.tickWater(20);
  const full=game.snapshot();
  assert.equal(full.waterLevel,WATER_RIM);
  assert.equal(full.overflowing,true);
  game.setFaucet(false);
  const level=game.snapshot().waterLevel;
  game.tickWater(5);
  const after=game.snapshot();
  assert.equal(after.overflowing,false);
  assert.equal(after.waterLevel,level);
});

test('placement requires a washed berry in the clean basin, counts each berry only once, and has no trash target',()=>{
  const game=createWashGame();
  const ripe=berries(game)[0];
  const unwashed=game.placeBerry(ripe.id,'clean-basin');
  assert.equal(unwashed.ok,false);
  assert.equal(unwashed.reason,'unwashed-in-clean');
  wash(game,ripe.id);
  const first=game.placeBerry(ripe.id,'clean-basin');
  assert.equal(first.ok,true);
  assert.equal(first.counted,true);
  assert.equal(game.counts().washedInClean,1);
  const again=game.placeBerry(ripe.id,'clean-basin');
  assert.equal(again.ok,true);
  assert.equal(again.counted,false);
  assert.equal(game.counts().washedInClean,1);
  const trash=game.placeBerry(ripe.id,'trash');
  assert.equal(trash.ok,false);
  assert.equal(trash.reason,'unknown-target');
  assert.equal(game.counts().washedInClean,1);
});

test('winning requires all 30 washed strawberries in the clean basin and does not mention a trash can',()=>{
  const game=createWashGame();
  for(const item of berries(game)){
    wash(game,item.id);
    game.placeBerry(item.id,'clean-basin');
  }
  assert.equal(game.counts().washedInClean,30);
  assert.equal(game.counts().bad,0);
  assert.equal(game.isWon(),true);
  assert.equal(game.snapshot().finished,true);
  assert.doesNotMatch(game.snapshot().hint,/垃圾桶|坏草莓/);
});

test('long press picks up only after the hold delay; moving too far or releasing early cancels',()=>{
  const tracker=createPressTracker({longPressMs:220,cancelPx:14});
  tracker.down(1,10,10,{type:'brush'});
  tracker.markStart(2000);
  assert.equal(tracker.canPick(2100),false);
  assert.equal(tracker.canPick(2220),true);
  const moved=createPressTracker({longPressMs:220,cancelPx:14});
  moved.down(1,10,10,{type:'berry',id:'good-0'});
  moved.markStart(2000);
  moved.move(1,40,10);
  assert.equal(moved.canPick(2300),false);
  const early=createPressTracker({longPressMs:220,cancelPx:14});
  early.down(1,10,10,{type:'brush'});
  early.markStart(2000);
  const up=early.up(1);
  assert.equal(up.released,false);
});

test('hold and release put a berry into a falling loose state without auto-moving it into a bin',()=>{
  const game=createWashGame();
  const ripe=berries(game)[0];
  wash(game,ripe.id);
  game.holdBerry(ripe.id);
  assert.equal(game.snapshot().held.type,'berry');
  assert.equal(berries(game).find(item=>item.id===ripe.id).location,'held');
  game.releaseHeld();
  assert.equal(game.snapshot().held,null);
  assert.equal(berries(game).find(item=>item.id===ripe.id).location,'loose');
  assert.equal(game.counts().washedInClean,0);
});

test('drop target uses the real landing opening and no longer has a trash opening',()=>{
  const layout=DEFAULT_LAYOUT;
  assert.equal(dropTargetFromPoint(layout.dirty.x,layout.dirty.z,0.3,layout),'dirty-basin');
  assert.equal(dropTargetFromPoint(layout.clean.x,layout.clean.z,0.3,layout),'clean-basin');
  assert.equal(dropTargetFromPoint(0,0,0.2,layout),'loose');
  assert.equal(dropTargetFromPoint(layout.clean.x,layout.clean.z,2.5,layout),'loose');
  assert.equal(dropTargetFromPoint(0,1.22,0.4,layout),'loose');
});

test('reset rebuilds 30 unwashed berries, clears water and faucet, and forgets holds',()=>{
  const game=createWashGame();
  const ripe=berries(game)[0];
  game.setFaucet(true);
  game.tickWater(20);
  wash(game,ripe.id);
  game.placeBerry(ripe.id,'clean-basin');
  game.holdBrush();
  game.reset();
  const state=game.snapshot();
  assert.equal(state.faucetOn,false);
  assert.equal(state.waterLevel,0);
  assert.equal(state.overflowing,false);
  assert.equal(state.held,null);
  assert.equal(state.finished,false);
  assert.equal(state.counts.good,30);
  assert.equal(state.counts.bad,0);
  assert.equal(state.counts.washedInClean,0);
  assert.equal(state.counts.inDirtyBasin,TOTAL_BERRIES);
  assert.equal(countsOf(state.berries).won,false);
  assert.doesNotMatch(state.hint,/垃圾桶|坏草莓/);
});

test('season 3 select page opens level 5 wash-berries and keeps levels 1-4',()=>{
  const select=fs.readFileSync(new URL('../season3.html',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv5.html',import.meta.url),'utf8');
  assert.match(select,/洗草莓/);
  assert.match(select,/season3-lv5\.html/);
  assert.match(select,/season3-lv1\.html/);
  assert.match(select,/season3-lv4\.html/);
  assert.match(select,/第1–5关已开放|第1-5关已开放|第1–5关/);
  assert.match(page,/洗草莓/);
  assert.match(page,/水龙头/);
  assert.match(page,/30 颗/);
  assert.doesNotMatch(page,/垃圾桶|坏草莓|坏果|岩浆币|0\.5%/);
  assert.match(page,/held-flag/);
  assert.match(page,/长按刷子/);
});

test('start button is a visible high-contrast control and is not disabled',()=>{
  const css=fs.readFileSync(new URL('../season3-lv5.css',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv5.html',import.meta.url),'utf8');
  assert.equal(css.trimStart().startsWith("'"), false);
  assert.match(css.substring(0,80), /^:root\s*\{/);
  const block=css.match(/button#start,button#again\s*\{([\s\S]*?)\}/);
  assert.ok(block);
  assert.match(block[1], /background(?:-color)?:\s*#c4452d/i);
  assert.match(block[1], /color:\s*#fff/i);
  const start=page.match(/<button([^>]*id="start"[^>]*)>([^<]*)<\/button>/);
  assert.ok(start);
  assert.doesNotMatch(start[1],/\bdisabled\b/);
  assert.equal(start[2].trim(),'开始洗草莓');
});

test('a leading stylesheet quote would drop :root and make the start button white on white',()=>{
  const css=fs.readFileSync(new URL('../season3-lv5.css',import.meta.url),'utf8');
  const first=css.split(/\r?\n/,1)[0];
  assert.equal(first.startsWith("'"), false);
  assert.match(first, /:root\s*\{/);
  assert.match(first, /--lava:/);
});

test('intro starts the 3D scene in the background and failed boots leave the start button usable',()=>{
  const pageJs=fs.readFileSync(new URL('../season3-lv5.js',import.meta.url),'utf8');
  assert.match(pageJs,/previewScene\(\)/);
  assert.match(pageJs,/showRenderError/);
  assert.match(pageJs,/intro-error/);
  assert.match(pageJs,/\$\('intro'\)\.hidden=false/);
  assert.match(pageJs,/start\.disabled=false/);
  assert.doesNotMatch(pageJs,/render-error'\)\.hidden=false/);
});
