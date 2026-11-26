import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  createWashGame,
  planFaucetClick,
  applyFaucetClick,
  flushPendingFaucetTick,
  faucetButtonLabel,
  WATER_RIM
} from '../lib/wash-berries.mjs';

function fakeView(){
  const ticks=[];
  return {
    ticks,
    resize(){this.resized=(this.resized||0)+1;},
    tick(dt,state){
      ticks.push({dt,faucetOn:state.faucetOn,waterLevel:state.waterLevel,overflowing:state.overflowing});
    }
  };
}

test('from the intro, the faucet button handler starts the game, turns water on, and ticks the view',()=>{
  const view=fakeView();
  const session={game:createWashGame(),introOpen:true,running:false,view,ticks:[]};
  assert.equal(session.game.snapshot().faucetOn,false);
  const first=applyFaucetClick(session);
  assert.equal(first.plan.startRound,true);
  assert.equal(session.introOpen,false);
  assert.equal(session.running,true);
  assert.equal(session.started,1);
  assert.equal(session.game.snapshot().faucetOn,true);
  assert.equal(session.label,'水龙头：开');
  assert.equal(session.pressed,true);
  assert.equal(view.ticks.length,1);
  assert.equal(view.ticks[0].faucetOn,true);
  session.game.tickWater(20);
  assert.equal(session.game.snapshot().waterLevel,WATER_RIM);
  assert.equal(session.game.snapshot().overflowing,true);
});

test('repeated faucet clicks after start toggle water off and on and keep label/aria state in sync',()=>{
  const view=fakeView();
  const session={game:createWashGame(),introOpen:true,running:false,view,ticks:[]};
  applyFaucetClick(session);
  const off=applyFaucetClick(session);
  assert.equal(off.plan.startRound,false);
  assert.equal(session.started,1);
  assert.equal(session.game.snapshot().faucetOn,false);
  assert.equal(session.label,'水龙头：关');
  assert.equal(session.pressed,false);
  const on=applyFaucetClick(session);
  assert.equal(on.state.faucetOn,true);
  assert.equal(session.label,faucetButtonLabel(true));
  assert.equal(session.pressed,true);
  assert.equal(view.ticks.length,3);
  assert.deepEqual(view.ticks.map(t=>t.faucetOn),[true,false,true]);
});

test('a faucet click before the 3D view is ready still stores faucetOn and flushes a tick once the view exists',()=>{
  const session={game:createWashGame(),introOpen:true,running:false,view:null,ticks:[]};
  const first=applyFaucetClick(session);
  assert.equal(first.state.faucetOn,true);
  assert.equal(session.introOpen,false);
  assert.equal(session.ticks[0].viewMissing,true);
  session.view=fakeView();
  assert.equal(flushPendingFaucetTick(session),true);
  assert.equal(session.view.ticks.length,1);
  assert.equal(session.view.ticks[0].faucetOn,true);
});

test('restarting a session and clicking the faucet again turns water back on',()=>{
  const view=fakeView();
  const session={game:createWashGame(),introOpen:false,running:true,view,ticks:[]};
  session.game.setFaucet(true);
  session.game.tickWater(20);
  session.game.reset();
  assert.equal(session.game.snapshot().faucetOn,false);
  session.introOpen=false;
  const again=applyFaucetClick(session);
  assert.equal(again.state.faucetOn,true);
  assert.equal(view.ticks.at(-1).faucetOn,true);
  assert.equal(session.label,'水龙头：开');
});

test('the page wires the real faucet button to the shared planner and does not block intro clicks',()=>{
  const page=fs.readFileSync(new URL('../season3-lv5.js',import.meta.url),'utf8');
  assert.match(page,/planFaucetClick/);
  assert.match(page,/startRound\(\{faucetOn:true\}\)/);
  assert.match(page,/onFaucetClick/);
  assert.doesNotMatch(page,/请先点「开始洗草莓」/);
  const plan=planFaucetClick({introOpen:true,faucetOn:false});
  assert.equal(plan.faucetOn,true);
  assert.equal(plan.startRound,true);
});
