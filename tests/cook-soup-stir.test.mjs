import assert from 'node:assert/strict';
import test from 'node:test';
import {createStirTracker, unwrapDelta, STIR_LAPS_NEEDED} from '../lib/cook-soup.mjs';

function circle(tracker,laps,steps=48,radius=0.4,cx=0,cz=0,sign=1){
  let last=null;
  for(let i=0;i<=steps*laps;i++){
    const a=sign*(i/steps)*Math.PI*2;
    last=tracker.sample(cx+Math.cos(a)*radius,cz+Math.sin(a)*radius);
  }
  return last;
}

test('unwrap keeps a crossing at plus or minus pi as a small step',()=>{
  const step=unwrapDelta(Math.PI*0.9,-Math.PI*0.9);
  assert.ok(Math.abs(step)>0);
  assert.ok(Math.abs(step)<1,`expected a short wrap, got ${step}`);
  const same=unwrapDelta(0.1,0.12);
  assert.ok(Math.abs(same-0.02)<1e-9);
});

test('five full clockwise or counterclockwise laps count as five, and the opposite direction also works',()=>{
  const cw=createStirTracker({cx:0,cz:0});
  const left=circle(cw,STIR_LAPS_NEEDED,48,0.4,0,0,1);
  assert.equal(left.laps,STIR_LAPS_NEEDED);
  const ccw=createStirTracker({cx:0,cz:0});
  const right=circle(ccw,STIR_LAPS_NEEDED,48,0.4,0,0,-1);
  assert.equal(right.laps,STIR_LAPS_NEEDED);
});

test('back-and-forth strokes cancel and do not farm laps, and center jitter is ignored',()=>{
  const tracker=createStirTracker({cx:0,cz:0,minRadius:0.22,jitterAngle:0.03});
  for(let i=0;i<8;i++){
    const a=i%2===0?0.2:-0.2;
    tracker.sample(Math.cos(a)*0.4,Math.sin(a)*0.4);
  }
  assert.equal(tracker.snapshot().laps,0);
  assert.ok(Math.abs(tracker.snapshot().radians)<1);
  const before=tracker.snapshot().radians;
  for(let i=0;i<20;i++)tracker.sample((Math.random()-0.5)*0.05,(Math.random()-0.5)*0.05);
  assert.equal(tracker.snapshot().radians,before);
  tracker.reset();
  assert.equal(circle(tracker,1).laps,1);
});
