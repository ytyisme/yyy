import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  createCookGame,
  createStirTracker,
  unwrapDelta,
  CUTS_NEEDED,
  SALT_SCOOPS_NEEDED,
  STIR_LAPS_NEEDED,
  LAYOUT,
  HOLD_PLANE_Y,
  toolReachable,
  COOK_BUILD_ID,
  PHASE
} from '../lib/cook-soup.mjs';
import {fitCameraForCookScene, applyCookCamera, isInView, cookSceneTargets} from '../lib/cook-soup-camera.mjs';
import * as THREE from '../lib/three.module.js';
import {bindDockActions, syncDockActions, COOK_EVENT_DEDUP_MS} from '../lib/cook-soup-ui.mjs';

function playCuts(game,n=CUTS_NEEDED){
  let last=null;
  for(let i=0;i<n;i++)last=game.cut('button');
  return last;
}

function goToPotWithScallion(game){
  playCuts(game);
  assert.equal(game.finishTransition().phase,PHASE.POT_SCALLION);
}

function dumpScallionInPot(game){
  goToPotWithScallion(game);
  assert.equal(game.pickShovel().ok,true);
  assert.equal(game.scoopPile().ok,true);
  const poured=game.pourPot();
  assert.equal(poured.ok,true);
  assert.equal(game.finishTransition().phase,PHASE.CUT_CARROT);
}

function goToSecondPot(game){
  dumpScallionInPot(game);
  playCuts(game);
  assert.equal(game.finishTransition().phase,PHASE.POT_FINISH);
  assert.equal(game.snapshot().scallionInPot,true);
}

test('a new game starts with a whole scallion on the table and an empty pot',()=>{
  const game=createCookGame();
  const state=game.snapshot();
  assert.equal(state.phase,PHASE.CUT_SCALLION);
  assert.equal(state.scallionCuts,0);
  assert.equal(state.carrotCuts,0);
  assert.equal(state.scallionInPot,false);
  assert.equal(state.saltInPot,0);
  assert.equal(state.finished,false);
  assert.match(state.hint,/大葱/);
});

test('cutting the scallion five times transitions once to the pot, and extra cuts during the transition do not count',()=>{
  const game=createCookGame();
  for(let i=0;i<4;i++){
    const result=game.cut('scene');
    assert.equal(result.ok,true);
    assert.equal(result.cuts,i+1);
    assert.equal(game.snapshot().transitioning,false);
  }
  const fifth=game.cut('button');
  assert.equal(fifth.ok,true);
  assert.equal(fifth.transition,PHASE.POT_SCALLION);
  assert.equal(game.snapshot().scallionCuts,5);
  assert.equal(game.snapshot().transitioning,true);
  const extra=game.cut('button');
  assert.equal(extra.ok,false);
  assert.equal(extra.reason,'transitioning');
  assert.equal(game.snapshot().scallionCuts,5);
  const again=game.interact('finish-transition');
  assert.equal(again.phase,PHASE.POT_SCALLION);
  const late=game.cut();
  assert.equal(late.ok,false);
  assert.equal(game.snapshot().phase,PHASE.POT_SCALLION);
});

test('scallion does not enter the pot until the shovel scoops and pours it',()=>{
  const game=createCookGame();
  goToPotWithScallion(game);
  assert.equal(game.snapshot().scallionInPot,false);
  const noShovel=game.scoopPile();
  assert.equal(noShovel.ok,false);
  assert.equal(noShovel.reason,'need-shovel');
  assert.equal(game.pickShovel().ok,true);
  const empty=game.pourPot();
  assert.equal(empty.ok,false);
  assert.equal(empty.reason,'empty-shovel');
  assert.equal(game.snapshot().scallionInPot,false);
  assert.equal(game.scoopPile().ok,true);
  const poured=game.pourPot();
  assert.equal(poured.ok,true);
  assert.equal(game.snapshot().scallionInPot,true);
});

test('after the scallion is in the pot, the table returns with a carrot and the pot still keeps the scallion',()=>{
  const game=createCookGame();
  dumpScallionInPot(game);
  const state=game.snapshot();
  assert.equal(state.phase,PHASE.CUT_CARROT);
  assert.equal(state.scallionInPot,true);
  assert.equal(state.carrotCuts,0);
  playCuts(game);
  const pot=game.finishTransition();
  assert.equal(pot.phase,PHASE.POT_FINISH);
  assert.equal(pot.state.scallionInPot,true);
  assert.equal(pot.state.carrotInPot,false);
  assert.ok(pot.state.actions.some(item=>item.id==='scoop-salt'));
});

test('salt only counts after scooping from the box and pouring into the pot, not empty taps',()=>{
  const game=createCookGame();
  goToSecondPot(game);
  const miss=game.scoopSalt({fromBox:false});
  assert.equal(miss.ok,false);
  assert.equal(miss.reason,'need-spoon');
  assert.equal(game.snapshot().saltInPot,0);
  assert.equal(game.pickSaltSpoon().ok,true);
  const empty=game.scoopSalt({fromBox:false});
  assert.equal(empty.ok,false);
  assert.equal(empty.reason,'miss-box');
  assert.equal(game.snapshot().saltInPot,0);
  assert.equal(game.scoopSalt({fromBox:true}).ok,true);
  assert.equal(game.snapshot().saltLoaded,true);
  assert.equal(game.snapshot().saltInPot,0,'loaded salt is not yet in the pot');
  const ready=game.snapshot();
  assert.equal(ready.readyToStir,false);
  assert.equal(game.pourSalt().ok,true);
  assert.equal(game.snapshot().saltInPot,1);
  game.scoopSalt({fromBox:true});
  game.pourSalt();
  game.scoopSalt({fromBox:true});
  game.pourSalt();
  assert.equal(game.snapshot().saltInPot,3);
});

test('carrot and salt can be added in either order, but stirring is locked until both are in the pot',()=>{
  const game=createCookGame();
  goToSecondPot(game);
  game.pickSaltSpoon();
  for(let i=0;i<SALT_SCOOPS_NEEDED;i++){
    game.scoopSalt({fromBox:true});
    game.pourSalt();
  }
  assert.equal(game.snapshot().saltInPot,3);
  const early=game.stirSample(LAYOUT.pot.pot.x+0.4,LAYOUT.pot.pot.z);
  assert.equal(early.ok,false);
  assert.equal(early.reason,'not-ready');
  game.pickShovel();
  game.scoopPile();
  game.pourPot();
  assert.equal(game.snapshot().carrotInPot,true);
  assert.equal(game.snapshot().scallionInPot,true);
  assert.equal(game.snapshot().readyToStir,true);
  const started=game.stirSample(LAYOUT.pot.pot.x+0.4,LAYOUT.pot.pot.z);
  assert.equal(started.ok,true);
});

test('reset clears cuts, pot contents, salt, stir and taste',()=>{
  const game=createCookGame();
  goToSecondPot(game);
  game.pickShovel();
  game.reset();
  const state=game.snapshot();
  assert.equal(state.phase,PHASE.CUT_SCALLION);
  assert.equal(state.scallionCuts,0);
  assert.equal(state.scallionInPot,false);
  assert.equal(state.saltInPot,0);
  assert.equal(state.stirLaps,0);
  assert.equal(state.held,null);
  assert.equal(state.finished,false);
});

test('tasting after five stir laps completes the level with no reward text',()=>{
  const game=createCookGame();
  goToSecondPot(game);
  game.pickShovel();game.scoopPile();game.pourPot();
  game.pickSaltSpoon();
  for(let i=0;i<3;i++){game.scoopSalt({fromBox:true});game.pourSalt();}
  const trackerSteps=40;
  for(let lap=0;lap<STIR_LAPS_NEEDED;lap++){
    for(let i=0;i<=trackerSteps;i++){
      const a=(lap+i/trackerSteps)*Math.PI*2;
      game.stirSample(LAYOUT.pot.pot.x+Math.cos(a)*0.4,LAYOUT.pot.pot.z+Math.sin(a)*0.4);
    }
  }
  const state=game.snapshot();
  assert.equal(state.transitioning,true);
  assert.equal(state.pendingPhase,PHASE.TASTE);
  const tastePhase=game.finishTransition();
  assert.equal(tastePhase.phase,PHASE.TASTE);
  assert.equal(tastePhase.state.finished,false);
  const tasted=game.taste();
  assert.equal(tasted.ok,true);
  assert.equal(tasted.state.finished,true);
  assert.equal(tasted.state.phase,PHASE.DONE);
  assert.doesNotMatch(tasted.state.hint,/岩浆币|奖励金币|随机/);
});

test('the shovel and salt box sit close enough to the hold plane to be picked up',()=>{
  assert.equal(toolReachable(LAYOUT.pot.shovelHome),true);
  assert.equal(toolReachable(LAYOUT.pot.saltBox),true);
  assert.equal(toolReachable(LAYOUT.pot.saltSpoonHome),true);
  assert.ok(Math.abs(LAYOUT.pot.shovelHome.y-HOLD_PLANE_Y)<0.45);
  assert.ok(Math.abs(LAYOUT.pot.saltBox.y-HOLD_PLANE_Y)<0.45);
});

test('fitted cameras keep the table and pot props in view on portrait and landscape',()=>{
  for(const aspect of [0.56,1,1.7]){
    for(const kind of ['table','pot']){
      const camera=new THREE.PerspectiveCamera();
      applyCookCamera(camera,aspect,kind);
      const points=cookSceneTargets(kind);
      for(const [name,xyz] of Object.entries(points)){
        assert.equal(isInView(camera,...xyz,0.98),true,`${kind} ${name} aspect ${aspect} should stay in view`);
      }
      const fitted=fitCameraForCookScene(aspect,kind);
      assert.ok(fitted.fov>0);
    }
  }
});

test('the season 3 select page opens this kitchen level without rewriting the season 2 level 6 entry',()=>{
  const select=fs.readFileSync(new URL('../season3.html',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv6.html',import.meta.url),'utf8');
  const knowledge=fs.readFileSync(new URL('../lib/xiaoyan-knowledge.json',import.meta.url),'utf8');
  const data=JSON.parse(knowledge);
  const s3=data.find(item=>item.id==='season3-level-6');
  const s2=data.find(item=>item.id==='level-6');
  assert.match(select,/season3-lv6\.html/);
  assert.match(select,/学做汤/);
  assert.match(select,/第1–5关已开放/);
  assert.match(page,/学做汤/);
  assert.match(page,/品尝这碗汤/);
  assert.match(page,new RegExp(COOK_BUILD_ID));
  assert.equal(page.includes("href=\"season3-lv6.css"),true);
  assert.ok(s3);
  assert.match(s3.title,/第三季第6关/);
  assert.match(s3.text,/学做汤/);
  assert.ok(!s3.keywords.includes('第6关'));
  assert.equal(s2.title,'第6关 · 保护野生狗奶');
  assert.match(s2.text,/狗奶/);
});

test('the stylesheet starts with :root and keeps high-contrast start and dock buttons out of the top edge',()=>{
  const css=fs.readFileSync(new URL('../season3-lv6.css',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../season3-lv6.html',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv6.js',import.meta.url),'utf8');
  assert.equal(css.trimStart().startsWith("'"),false);
  assert.match(css.split(/\n/,1)[0],/:root\s*\{/);
  assert.match(css,/button#start,button#again[\s\S]*background(?:-color)?:\s*#c4452d/);
  assert.match(css,/-webkit-app-region:\s*no-drag/);
  assert.match(css,/--lv6-music-width/);
  assert.match(html,/data-cook-action="taste"/);
  assert.match(html,/data-cook-action="scoop-salt"/);
  const header=html.match(/<header>[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(header,/data-cook-action/);
  assert.match(page,/bindDockActions\(document,\s*onAction\)/);
  assert.match(page,/handlePick/);
  assert.match(page,/finishTransition/);
});

class FakeEl extends EventTarget{
  constructor(attrs={}){super();this.attrs={...attrs};this.textContent='';this.disabled=false;this.hidden=false;this.children=[];}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return Object.prototype.hasOwnProperty.call(this.attrs,k)?this.attrs[k]:null;}
  querySelectorAll(sel){
    const out=[];
    const walk=n=>{
      if(n!==this && sel==='[data-cook-action]' && n.getAttribute?.('data-cook-action')!=null)out.push(n);
      for(const c of n.children||[])walk(c);
    };
    walk(this);
    return out;
  }
  append(...n){this.children.push(...n);return this;}
}

test('dock buttons dispatch through the shared binder and do not double-fire on click after pointerdown',()=>{
  const root=new FakeEl();
  const cut=new FakeEl({'data-cook-action':'cut'});
  cut.textContent='切菜';
  root.append(cut);
  const game=createCookGame();
  let now=1000;
  bindDockActions(root,action=>game.interact(action,{source:'button'}),()=>now);
  const down=new Event('pointerdown',{bubbles:true,cancelable:true});
  Object.defineProperty(down,'button',{value:0});
  down.preventDefault=()=>{};
  cut.dispatchEvent(down);
  assert.equal(game.snapshot().scallionCuts,1);
  cut.dispatchEvent(new Event('click',{bubbles:true,cancelable:true}));
  assert.equal(game.snapshot().scallionCuts,1);
  now+=COOK_EVENT_DEDUP_MS+1;
  cut.dispatchEvent(down);
  assert.equal(game.snapshot().scallionCuts,2);
  const state=game.snapshot();
  syncDockActions(root,state);
  assert.equal(cut.hidden,false);
  assert.equal(cut.disabled,false);
});
