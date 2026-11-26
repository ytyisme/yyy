import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  FAIL_TIMING,
  FAIL_SCREEN_SRC,
  FAIL_SCREEN_LETTERBOX,
  FAIL_PHASE_ORDER,
  BLACKOUT_BAR_FLASH_MS,
  BLACKOUT_BAR_CUES,
  BLACKOUT_BAR_BLUE,
  BLACKOUT_BAR_YELLOW,
  hairlineCssPx,
  applyFailBarHairline,
  failSequenceStarts,
  failSequenceAt,
  failEmitterOrigin,
  failFxForPhase,
  blackoutBarState,
  nextBlackoutBarBoundary,
  createFailSequence
} from '../lib/wire-puzzle-fail-sequence.mjs';
import {LAYOUT, createWireGame, WIRE_BUILD_ID, createManualWireDrag, isInsideNukeBody} from '../lib/wire-puzzle.mjs';

function fakeClock(){
  let time=0;
  let nextId=1;
  const timers=new Map();
  const api={
    now:()=>time,
    schedule(fn,ms){
      const id=nextId++;
      timers.set(id,{at:time+Math.max(0,ms),fn});
      return id;
    },
    clear(id){timers.delete(id);},
    advance(ms){
      const target=time+ms;
      while(true){
        let soon=null;
        for(const [id,item] of timers){
          if(item.at<=target&&(!soon||item.at<soon.at))soon={id,...item};
        }
        if(!soon){time=target;return;}
        timers.delete(soon.id);
        time=soon.at;
        soon.fn();
      }
    },
    jump(to){
      if(to<time)time=to;
      else api.advance(to-time);
    },
    pending(){return timers.size;}
  };
  return api;
}

test('phase boundaries keep 30s black, 50s bluescreen, then a steady 5000ms white hold',()=>{
  assert.equal(FAIL_TIMING.smoke,1200);
  assert.equal(FAIL_TIMING.sparks,800);
  assert.equal(FAIL_TIMING.black,300);
  assert.equal(FAIL_TIMING.flash,100);
  assert.equal(FAIL_TIMING.blackout,30000);
  assert.equal(FAIL_TIMING.bluescreen,50000);
  assert.equal(FAIL_TIMING.whitehold,5000);
  assert.equal(FAIL_TIMING.squeak,undefined);
  const {starts,total}=failSequenceStarts();
  assert.equal(starts.smoke,0);
  assert.equal(starts.sparks,1200);
  assert.equal(starts.black,2000);
  assert.equal(starts.flash,2300);
  assert.equal(starts.blackout,2400);
  assert.equal(starts.bluescreen,32400);
  assert.equal(starts.whitehold,82400);
  assert.equal(starts.done,87400);
  assert.equal(total,87400);
  assert.deepEqual([...FAIL_PHASE_ORDER],['smoke','sparks','black','flash','blackout','bluescreen','whitehold']);
  const edges=[
    [0,'smoke'],[1199,'smoke'],[1200,'sparks'],[1999,'sparks'],
    [2000,'black'],[2299,'black'],[2300,'flash'],[2399,'flash'],
    [2400,'blackout'],[32399,'blackout'],[32400,'bluescreen'],[82399,'bluescreen'],
    [82400,'whitehold'],[87399,'whitehold'],[87400,'done']
  ];
  for(const [at,phase] of edges){
    assert.equal(failSequenceAt(at).phase,phase,`elapsed ${at} should be ${phase}`);
  }
});

test('the early white flash is 100ms once, and the ending white hold is a separate steady 5000ms',()=>{
  let flashes=0;
  let holds=0;
  for(let t=0;t<=87400;t+=10){
    const snap=failSequenceAt(t);
    if(snap.flashActive){
      flashes+=1;
      assert.equal(snap.layer,'white');
      assert.equal(snap.phase,'flash');
      assert.equal(snap.whiteholdActive,false);
    }
    if(snap.whiteholdActive){
      holds+=1;
      assert.equal(snap.layer,'whitehold');
      assert.equal(snap.phase,'whitehold');
      assert.equal(snap.flashActive,false);
      assert.deepEqual(snap.buttons,[]);
    }
  }
  assert.equal(flashes,10);
  assert.equal(holds,500);
  assert.equal(failSequenceAt(2300).flashActive,true);
  assert.equal(failSequenceAt(2400).flashActive,false);
  assert.equal(failSequenceAt(82399).layer,'bluescreen');
  assert.equal(failSequenceAt(82400).whiteholdActive,true);
  assert.equal(failSequenceAt(87399).whiteholdActive,true);
  assert.equal(failSequenceAt(87400).whiteholdActive,false);
});

test('smoke and sparks emit from the cartoon nuke body and keep the 3D scene visible before any black screen',()=>{
  const origin=failEmitterOrigin(LAYOUT);
  const n=LAYOUT.nuke;
  assert.equal(origin.x,n.x);
  assert.ok(Math.abs(origin.y-(n.y+n.radius*0.92))<1e-9);
  assert.ok(Math.abs(origin.z-(n.z+n.bodyLength*0.42))<1e-9);
  const bodyFront=n.z+n.bodyLength/2;
  const bodyBack=n.z-n.bodyLength/2;
  assert.ok(origin.z>=bodyBack&&origin.z<=bodyFront);
  assert.ok(Math.abs(Math.hypot(origin.x-n.x,origin.y-n.y)-n.radius*0.92)<1e-9);
  assert.equal(isInsideNukeBody(origin),true);
  const smoke=failSequenceAt(0);
  const sparks=failSequenceAt(1200);
  const black=failSequenceAt(2000);
  assert.equal(smoke.sceneVisible,true);
  assert.equal(smoke.layer,'none');
  assert.equal(smoke.showSmoke,true);
  assert.equal(smoke.showSparks,false);
  assert.equal(sparks.sceneVisible,true);
  assert.equal(sparks.showSparks,true);
  assert.equal(sparks.layer,'none');
  assert.equal(black.sceneVisible,false);
  assert.equal(black.layer,'black');
  assert.equal(failFxForPhase('smoke').sceneVisible,true);
  assert.equal(failFxForPhase('sparks').emitSparks,true);
  const css=fs.readFileSync(new URL('../season3-lv7.css',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../season3-lv7.html',import.meta.url),'utf8');
  const view=fs.readFileSync(new URL('../lib/wire-puzzle-view.mjs',import.meta.url),'utf8');
  const seq=fs.readFileSync(new URL('../lib/wire-puzzle-fail-sequence.mjs',import.meta.url),'utf8');
  assert.match(css,/#fail-cinema\{[^}]*background:transparent/);
  assert.match(css,/#fail-cinema\[data-phase="smoke"\],[^}]*background:transparent/);
  assert.match(css,/#fail-cinema\[data-phase="whitehold"\]\{background:#fff\}/);
  assert.match(css,/#fail-cinema\[data-phase="whitehold"\] \.fail-whitehold/);
  assert.doesNotMatch(css,/\.fail-smoke span/);
  assert.doesNotMatch(html,/class="fail-fx fail-smoke"/);
  assert.match(html,/fail-whitehold/);
  assert.match(view,/failEmitterOrigin\(LAYOUT\)/);
  assert.match(view,/userData\.role='fail-emitter'/);
  assert.match(view,/function setFailFx/);
  assert.match(view,/function makeNuke/);
  assert.match(view,/userData\.kind='nuke'/);
  assert.match(view,/ConeGeometry/);
  assert.match(view,/nuke-warning/);
  assert.doesNotMatch(view,/function makeBox|userData\.kind='box'|BoxGeometry\(LAYOUT\.box\.width/);
  assert.doesNotMatch(seq,/AudioContext|playFaultSqueak|unlockWireAudio|squeak/);
  assert.doesNotMatch(html,/squeak/);
});

test('the bluescreen and ending white hold have no buttons and keep the original letterboxed image asset',()=>{
  const blue=failSequenceAt(32400);
  const white=failSequenceAt(82400);
  assert.equal(blue.phase,'bluescreen');
  assert.deepEqual(blue.buttons,[]);
  assert.equal(white.phase,'whitehold');
  assert.deepEqual(white.buttons,[]);
  const html=fs.readFileSync(new URL('../season3-lv7.html',import.meta.url),'utf8');
  const cinema=html.slice(html.indexOf('id="fail-cinema"'),html.indexOf('season3-lv7.js'));
  assert.match(cinema,/fault-screen\.png/);
  assert.doesNotMatch(cinema,/<button/i);
  assert.doesNotMatch(cinema,/重开|跳过|再来|开始接线|重开再试/);
  assert.equal(FAIL_SCREEN_SRC,'./assets/season3/wire-puzzle/fault-screen.png');
  assert.equal(FAIL_SCREEN_LETTERBOX,'#3376d1');
  const img=fs.readFileSync(new URL('../assets/season3/wire-puzzle/fault-screen.png',import.meta.url));
  assert.equal(img[0],0x89);
  assert.equal(img.length,322988);
});

test('a running sequence ignores a second start, follows the clock after a time jump, and cancel prevents a late recover',()=>{
  const clock=fakeClock();
  const phases=[];
  const recovers=[];
  const seq=createFailSequence({
    now:clock.now,
    schedule:clock.schedule,
    clear:clock.clear,
    onChange:snap=>phases.push(snap.phase),
    onRecover:()=>recovers.push(clock.now())
  });
  assert.equal(seq.start().ok,true);
  assert.equal(seq.start().reason,'already-running');
  clock.jump(1000);
  seq.sync();
  assert.equal(seq.snapshot().phase,'smoke');
  clock.jump(32400);
  seq.sync();
  assert.equal(seq.snapshot().phase,'bluescreen');
  clock.jump(82399);
  seq.sync();
  assert.equal(seq.snapshot().phase,'bluescreen');
  clock.jump(82400);
  seq.sync();
  assert.equal(seq.snapshot().phase,'whitehold');
  clock.jump(87399);
  seq.sync();
  assert.equal(seq.snapshot().phase,'whitehold');
  clock.jump(87400);
  seq.sync();
  assert.equal(seq.snapshot().phase,'done');
  assert.deepEqual(recovers,[87400]);
  assert.ok(phases.includes('smoke')&&phases.includes('sparks')&&phases.includes('black')&&phases.includes('flash')&&phases.includes('blackout')&&phases.includes('bluescreen')&&phases.includes('whitehold')&&phases.includes('done'));
  assert.equal(phases.filter(item=>item==='flash').length,1);
  assert.ok(!phases.includes('squeak'));

  const clock2=fakeClock();
  let late=0;
  const seq2=createFailSequence({
    now:clock2.now,
    schedule:clock2.schedule,
    clear:clock2.clear,
    onRecover:()=>{late+=1;}
  });
  seq2.start();
  clock2.jump(5000);
  seq2.sync();
  seq2.cancel();
  clock2.jump(90000);
  seq2.sync();
  assert.equal(late,0);
  assert.equal(seq2.snapshot().running,false);
  assert.equal(clock2.pending(),0);
});

test('winning never starts a fault sequence, and a failed round only starts one sequence',()=>{
  const game=createWireGame();
  const drag=createManualWireDrag(game);
  drag.down({pointerId:1,hit:{type:'wire',id:'wire-red'}});
  drag.up({pointerId:1,portHit:{type:'port',id:'port-hei'}});
  drag.down({pointerId:2,hit:{type:'wire',id:'wire-yellow'}});
  drag.up({pointerId:2,portHit:{type:'port',id:'port-zi'}});
  drag.down({pointerId:3,hit:{type:'wire',id:'wire-green'}});
  const won=drag.up({pointerId:3,portHit:{type:'port',id:'port-lan'}});
  assert.equal(won.won,true);
  assert.equal(won.exploded,undefined);

  const failed=createWireGame();
  const bad=createManualWireDrag(failed);
  bad.down({pointerId:8,hit:{type:'wire',id:'wire-red'}});
  const boom=bad.up({pointerId:8,portHit:{type:'port',id:'port-lan'}});
  assert.equal(boom.explodeOnce,true);
  const locked=failed.connect('wire-yellow','port-zi');
  assert.equal(locked.exploded,true);
  assert.equal(failed.snapshot().explodeCount,1);
});

test('the page uses a clock-driven cinema without squeak or AudioContext unlock code',()=>{
  const page=fs.readFileSync(new URL('../season3-lv7.js',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../season3-lv7.html',import.meta.url),'utf8');
  const css=fs.readFileSync(new URL('../season3-lv7.css',import.meta.url),'utf8');
  const seq=fs.readFileSync(new URL('../lib/wire-puzzle-fail-sequence.mjs',import.meta.url),'utf8');
  assert.match(page,/createFailSequence/);
  assert.match(page,/beginFailCinema/);
  assert.match(page,/cancelFailCinema/);
  assert.match(page,/recoverAfterCinema/);
  assert.match(page,/game\.reset\(\)/);
  assert.match(page,/setFailFx/);
  assert.match(page,/failCinema\.sync\(\)/);
  assert.doesNotMatch(page,/showFailLater|unlockWireAudio|playFaultSqueak|playSqueak|AudioContext|squeak/);
  assert.doesNotMatch(seq,/AudioContext|playFaultSqueak|squeak|isWireSfxMuted/);
  assert.doesNotMatch(css,/squeak/);
  assert.doesNotMatch(page,/data-leak|dataset\.leak|fail-leak/);
  assert.doesNotMatch(css,/fail-leak|data-leak/);
  assert.doesNotMatch(html,/fail-leak/);
  assert.doesNotMatch(seq,/BLACKOUT_LEAK|blackoutLeakState|fail-leak/);
  assert.match(css,/body\.wire-fail-cinema #game-theme-music/);
  assert.match(html,new RegExp(WIRE_BUILD_ID));
  assert.equal(WIRE_BUILD_ID,'wire-20261115k');
});

test('blackout keeps 30s and only flashes left bars at 0ms, 3000ms and 5000ms',()=>{
  assert.equal(FAIL_TIMING.blackout,30000);
  assert.equal(BLACKOUT_BAR_FLASH_MS,150);
  assert.deepEqual([...BLACKOUT_BAR_CUES],[0,3000,5000]);
  assert.ok(BLACKOUT_BAR_FLASH_MS>=100&&BLACKOUT_BAR_FLASH_MS<=150);
  const {starts,total}=failSequenceStarts();
  assert.equal(starts.blackout,2400);
  assert.equal(starts.bluescreen,32400);
  assert.equal(total,87400);
  const at=(phaseElapsed)=>failSequenceAt(starts.blackout+phaseElapsed);
  const first=at(0);
  assert.equal(first.phase,'blackout');
  assert.equal(first.bars.showBlueBars,true);
  assert.equal(first.bars.showYellowBar,false);
  assert.equal(first.bars.blueCount,2);
  assert.equal(first.bars.cue,0);
  assert.equal(at(149).bars.showBlueBars,true);
  assert.equal(at(150).bars.showBlueBars,false);
  assert.equal(at(150).bars.flashActive,false);
  const second=at(3000);
  assert.equal(second.phase,'blackout');
  assert.equal(second.bars.showBlueBars,true);
  assert.equal(second.bars.showYellowBar,true);
  assert.equal(second.bars.cue,1);
  assert.equal(at(3149).bars.showYellowBar,true);
  assert.equal(at(3150).bars.showBlueBars,false);
  assert.equal(at(3150).bars.showYellowBar,false);
  const third=at(5000);
  assert.equal(third.phase,'blackout');
  assert.equal(third.bars.showBlueBars,true);
  assert.equal(third.bars.showYellowBar,false);
  assert.equal(third.bars.cue,2);
  assert.equal(at(5149).bars.showBlueBars,true);
  assert.equal(at(5150).bars.showBlueBars,false);
  assert.equal(at(5150).bars.showYellowBar,false);
  assert.equal(at(29999).phase,'blackout');
  assert.equal(at(29999).bars.flashActive,false);
  assert.equal(at(30000).phase,'bluescreen');
  assert.equal(at(30000).bars.showBlueBars,false);
  // other phases never leak bars, including the earlier short black and the 100ms full white flash
  for(const elapsed of [0,1200,2000,2299,2300,2399,32400,82399,82400,87399,87400]){
    const snap=failSequenceAt(elapsed);
    assert.equal(snap.bars.showBlueBars,false,`elapsed ${elapsed} should not show blue bars`);
    assert.equal(snap.bars.showYellowBar,false,`elapsed ${elapsed} should not show yellow bar`);
    assert.equal(snap.phase==='blackout',false);
  }
  assert.equal(nextBlackoutBarBoundary(0),150);
  assert.equal(nextBlackoutBarBoundary(150),3000);
  assert.equal(nextBlackoutBarBoundary(3000),3150);
  assert.equal(nextBlackoutBarBoundary(5000),5150);
  assert.equal(nextBlackoutBarBoundary(5150),null);
  assert.equal(at(0).nextAt,starts.blackout+150);
  assert.equal(at(150).nextAt,starts.blackout+3000);
  assert.equal(at(5150).nextAt,starts.bluescreen);
});

test('blackout bars are two left blues plus one adjacent yellow, never a full-screen blue flash or a loop',()=>{
  assert.equal(BLACKOUT_BAR_BLUE,'#2f6dff');
  assert.equal(BLACKOUT_BAR_YELLOW,'#ffd400');
  const html=fs.readFileSync(new URL('../season3-lv7.html',import.meta.url),'utf8');
  const css=fs.readFileSync(new URL('../season3-lv7.css',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv7.js',import.meta.url),'utf8');
  const cinema=html.slice(html.indexOf('id="fail-cinema"'),html.indexOf('season3-lv7.js'));
  assert.equal((cinema.match(/fail-bar-blue/g)||[]).length,2);
  assert.equal((cinema.match(/fail-bar-yellow/g)||[]).length,1);
  const yellowAt=cinema.indexOf('fail-bar-yellow');
  const blueA=cinema.indexOf('data-bar="blue-a"');
  const blueB=cinema.indexOf('data-bar="blue-b"');
  assert.ok(yellowAt>=0&&yellowAt<blueA&&blueA<blueB);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*justify-content:flex-start/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*inset:0 auto 0 0/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*width:max-content/);
  assert.match(css,/#fail-cinema\{[^}]*inset:0/);
  assert.match(css,/#fail-cinema\{[^}]*padding:0/);
  assert.match(css,/#fail-cinema\{[^}]*border-radius:0/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*top:0/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*bottom:0/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*height:100%/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*padding:0 0 0 clamp\(10px,2vw,24px\)/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*border-radius:0/);
  assert.doesNotMatch(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*8vh/);
  assert.doesNotMatch(css,/#fail-cinema\[data-phase="blackout"\] \.fail-bars\{[^}]*safe-area/);
  assert.match(css,/\.fail-bar\{[^}]*height:100%/);
  assert.match(css,/\.fail-bar\{[^}]*align-self:stretch/);
  assert.match(css,/\.fail-bar\{[^}]*padding:0/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\]\[data-bars-blue="1"\] \.fail-bar-blue\{opacity:1;background:#2f6dff\}/);
  assert.match(css,/#fail-cinema\[data-phase="blackout"\]\[data-bars-yellow="1"\] \.fail-bar-yellow\{opacity:1;background:#ffd400\}/);
  assert.match(css,/#fail-cinema\{[^}]*--fail-bar-width:1px/);
  assert.match(css,/\.fail-bar\{[^}]*width:var\(--fail-bar-width\)/);
  assert.match(css,/\.fail-bar\{[^}]*flex:0 0 var\(--fail-bar-width\)/);
  assert.match(css,/\.fail-bar\{[^}]*max-width:var\(--fail-bar-width\)/);
  assert.match(css,/\.fail-bar\{[^}]*min-width:0/);
  assert.match(css,/\.fail-bar\{[^}]*box-shadow:none/);
  assert.match(css,/\.fail-bar\{[^}]*filter:none/);
  assert.doesNotMatch(css,/\.fail-bar\{[^}]*clamp\(/);
  assert.doesNotMatch(css,/\.fail-bar\{[^}]*blur\(/);
  assert.match(page,/applyFailBarHairline/);
  assert.match(page,/syncFailBarHairline/);
  assert.match(page,/resize[\s\S]*syncFailBarHairline|syncFailBarHairline[\s\S]*resize/);
  assert.doesNotMatch(css,/@keyframes[^}]*fail-bar|fail-bar[^;{]*animation/);
  assert.match(page,/dataset\.barsBlue|data-bars-blue/);
  assert.match(page,/dataset\.barsYellow|data-bars-yellow/);
  assert.match(page,/removeAttribute\('data-bars-blue'\)/);
  assert.match(page,/removeAttribute\('data-bars-yellow'\)/);
  assert.doesNotMatch(page,/setTimeout\([^)]*bar|setInterval/);
  const {starts}=failSequenceStarts();
  let blueOn=0,yellowOn=0,cues=new Set();
  for(let t=starts.blackout;t<starts.bluescreen;t+=10){
    const bars=failSequenceAt(t).bars;
    if(bars.showBlueBars)blueOn+=1;
    if(bars.showYellowBar){
      yellowOn+=1;
      assert.equal(bars.showBlueBars,true);
    }
    if(bars.cue!=null)cues.add(bars.cue);
  }
  assert.equal(blueOn,45);
  assert.equal(yellowOn,15);
  assert.deepEqual([...cues].sort(),[0,1,2]);
});

test('jumping past a bar window does not replay it or extend the 30s blackout, and cancel clears bars',()=>{
  const clock=fakeClock();
  const seen=[];
  const recovers=[];
  const seq=createFailSequence({
    now:clock.now,
    schedule:clock.schedule,
    clear:clock.clear,
    onChange:snap=>seen.push({t:clock.now(),phase:snap.phase,bars:{...snap.bars}}),
    onRecover:()=>recovers.push(clock.now())
  });
  seq.start();
  clock.jump(2400);
  seq.sync();
  assert.equal(seq.snapshot().phase,'blackout');
  assert.equal(seq.snapshot().bars.cue,0);
  clock.jump(5400);
  seq.sync();
  assert.equal(seq.snapshot().bars.cue,1);
  assert.equal(seq.snapshot().bars.showYellowBar,true);
  clock.jump(6000);
  seq.sync();
  assert.equal(seq.snapshot().phase,'blackout');
  assert.equal(seq.snapshot().bars.showBlueBars,false);
  assert.equal(seq.snapshot().bars.showYellowBar,false);
  assert.ok(!seen.some(item=>item.t>=6000&&item.bars.cue===1),'must not replay the 3000ms flash after its window');
  clock.jump(20000);
  seq.sync();
  assert.equal(seq.snapshot().phase,'blackout');
  assert.equal(seq.snapshot().elapsed,20000);
  assert.equal(seq.snapshot().phaseElapsed,17600);
  assert.equal(failSequenceAt(20000).nextAt,32400);
  clock.jump(32399);
  seq.sync();
  assert.equal(seq.snapshot().phase,'blackout');
  clock.jump(32400);
  seq.sync();
  assert.equal(seq.snapshot().phase,'bluescreen');
  assert.equal(seq.snapshot().bars.showBlueBars,false);

  const clock2=fakeClock();
  let late=0;
  const seq2=createFailSequence({
    now:clock2.now,
    schedule:clock2.schedule,
    clear:clock2.clear,
    onRecover:()=>{late+=1;}
  });
  seq2.start();
  clock2.jump(2500);
  seq2.sync();
  assert.equal(seq2.snapshot().bars.cue,0);
  seq2.cancel();
  assert.equal(seq2.snapshot().bars.showBlueBars,false);
  assert.equal(seq2.snapshot().bars.showYellowBar,false);
  clock2.jump(90000);
  seq2.sync();
  assert.equal(late,0);
  assert.equal(clock2.pending(),0);
  assert.equal(blackoutBarState('black',100).showBlueBars,false);
  assert.equal(blackoutBarState('flash',0).showBlueBars,false);
  assert.equal(blackoutBarState('bluescreen',0).showYellowBar,false);
  assert.equal(blackoutBarState('whitehold',0).showBlueBars,false);
});

test('blackout bars are one device pixel wide via 1/devicePixelRatio CSS pixels',()=>{
  assert.equal(hairlineCssPx(1),1);
  assert.equal(hairlineCssPx(2),0.5);
  assert.equal(hairlineCssPx(3),1/3);
  assert.equal(hairlineCssPx(1.25),0.8);
  assert.equal(hairlineCssPx(0),1);
  assert.equal(hairlineCssPx(-2),1);
  assert.equal(hairlineCssPx(NaN),1);
  assert.equal(hairlineCssPx(undefined),1);
  const props={};
  const target={style:{setProperty(name,value){props[name]=value;}}};
  const applied=applyFailBarHairline(target,2);
  assert.equal(applied.ok,true);
  assert.equal(applied.widthPx,0.5);
  assert.equal(props['--fail-bar-width'],'0.5px');
  assert.equal(applyFailBarHairline(null,2).ok,false);
  assert.equal(applyFailBarHairline(target,3).widthPx,1/3);
  assert.equal(props['--fail-bar-width'],`${1/3}px`);
  const resized=applyFailBarHairline(target,1);
  assert.equal(resized.widthPx,1);
  assert.equal(props['--fail-bar-width'],'1px');
  const {starts,total}=failSequenceStarts();
  assert.equal(FAIL_TIMING.blackout,30000);
  assert.equal(BLACKOUT_BAR_FLASH_MS,150);
  assert.deepEqual([...BLACKOUT_BAR_CUES],[0,3000,5000]);
  assert.equal(total,87400);
  assert.equal(failSequenceAt(starts.blackout).bars.showBlueBars,true);
  assert.equal(failSequenceAt(starts.blackout+3000).bars.showYellowBar,true);
  assert.equal(failSequenceAt(starts.blackout+5000).bars.showYellowBar,false);
});
