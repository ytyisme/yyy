import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  createWireGame,
  createManualWireDrag,
  isCorrectPair,
  WIRES,
  PORTS,
  PORT_ORDER,
  LAYOUT,
  NUKE,
  isInsideNukeBody,
  nukeExtentPoints,
  WIRE_BUILD_ID,
  HINT_PLAYING
} from '../lib/wire-puzzle.mjs';
import {bindWireActions, WIRE_EVENT_DEDUP_MS} from '../lib/wire-puzzle-ui.mjs';
import {applyWireCamera, isInView, wirePuzzleTargets, rayFromPointer, pickPortByRay, pointerOnDragPlane, dragThroughPoint, projectPointerFromWorld} from '../lib/wire-puzzle-camera.mjs';
import * as THREE from '../lib/three.module.js';

function connectAllCorrect(game){
  assert.equal(game.connect('wire-red','port-hei').ok,true);
  assert.equal(game.connect('wire-yellow','port-zi').ok,true);
  return game.connect('wire-green','port-lan');
}

test('correctness is decided by the written label, never by the wire color',()=>{
  for(const wire of WIRES){
    for(const port of PORTS){
      assert.equal(isCorrectPair(wire.id,port.id),wire.label===port.label);
      if(wire.label===port.label)assert.notEqual(wire.color,port.color,'a correct pair must not also be a same-color match');
    }
  }
  assert.equal(isCorrectPair('wire-red','port-hei'),true);
  assert.equal(isCorrectPair('wire-red','port-lan'),false);
  assert.equal(isCorrectPair('wire-yellow','port-zi'),true);
  assert.equal(isCorrectPair('wire-green','port-lan'),true);
  assert.notEqual(WIRES[0].color,PORTS.find(p=>p.label===WIRES[0].label).color);
});

test('connecting all three by label wins and then locks so a later mismatch cannot explode',()=>{
  const game=createWireGame();
  const last=connectAllCorrect(game);
  assert.equal(last.ok,true);
  assert.equal(last.won,true);
  assert.equal(game.snapshot().status,'won');
  assert.equal(game.snapshot().connectedCount,3);
  const late=game.connect('wire-red','port-lan');
  assert.equal(late.ok,false);
  assert.equal(late.reason,'locked');
  assert.equal(game.snapshot().status,'won');
  assert.equal(game.snapshot().explodeCount,0);
  assert.doesNotMatch(game.snapshot().hint,/岩浆币|倒计时|奖励金币/);
});

test('every wrong label pair explodes, and a second attempt does not fire explosion again',()=>{
  const wrongs=[];
  for(const wire of WIRES){
    for(const port of PORTS){
      if(wire.label===port.label)continue;
      wrongs.push([wire.id,port.id]);
    }
  }
  assert.equal(wrongs.length,6);
  for(const [wireId,portId] of wrongs){
    const game=createWireGame();
    const first=game.connect(wireId,portId);
    assert.equal(first.ok,false);
    assert.equal(first.reason,'wrong-connection');
    assert.equal(first.exploded,true);
    assert.equal(first.explodeOnce,true);
    assert.equal(game.snapshot().explodeCount,1);
    assert.equal(game.snapshot().status,'exploded');
    const second=game.connect(wireId,portId);
    assert.equal(second.ok,false);
    assert.equal(game.snapshot().explodeCount,1);
  }
});

test('already-connected wires, occupied ports and empty drops do not count as mistakes',()=>{
  const game=createWireGame();
  assert.equal(game.connect('wire-red','port-hei').ok,true);
  const again=game.connect('wire-red','port-hei');
  assert.equal(again.ok,false);
  assert.equal(again.reason,'already-connected');
  assert.equal(game.snapshot().status,'playing');
  const taken=game.connect('wire-yellow','port-hei');
  assert.equal(taken.ok,false);
  assert.equal(taken.reason,'port-occupied');
  assert.equal(game.snapshot().status,'playing');
  assert.equal(game.snapshot().connectedCount,1);
  const empty=game.connect('wire-yellow',null);
  assert.equal(empty.ok,false);
  assert.equal(empty.reason,'empty-drop');
  assert.equal(game.snapshot().status,'playing');
  const dropped=game.dropAt('wire-yellow',{x:0,y:1,z:2});
  assert.equal(dropped.reason,'empty-drop');
  assert.equal(game.snapshot().explodeCount,0);
});

test('a correct-then-wrong failure resets all three wires on restart',()=>{
  const game=createWireGame();
  game.connect('wire-red','port-hei');
  game.connect('wire-yellow','port-lan');
  assert.equal(game.snapshot().status,'exploded');
  assert.equal(game.snapshot().connectedCount,1);
  const again=game.reset();
  assert.equal(again.status,'playing');
  assert.equal(again.connectedCount,0);
  assert.equal(Object.keys(again.connections).length,0);
  assert.equal(again.explodeCount,0);
  assert.equal(again.selectedWire,null);
  assert.equal(connectAllCorrect(game).won,true);
});

test('clicking a wire and then a port does not connect; only a drag release on a port does',()=>{
  const game=createWireGame();
  assert.equal(game.handlePick({type:'wire',id:'wire-green'}).ok,true);
  assert.equal(game.snapshot().draggingWire,'wire-green');
  const clicked=game.handlePick({type:'port',id:'port-lan'});
  assert.equal(clicked.ok,false);
  assert.equal(clicked.reason,'need-drag');
  assert.equal(game.snapshot().connections['wire-green'],undefined);
  const byButton=game.interact('choose-port',{portId:'port-lan'});
  assert.equal(byButton.ok,false);
  assert.equal(byButton.reason,'need-drag');
  assert.equal(game.snapshot().connections['wire-green'],undefined);
  const dropped=game.releaseDrag('wire-green','port-lan');
  assert.equal(dropped.ok,true);
  assert.equal(game.snapshot().connections['wire-green'],'port-lan');
});

test('ports are not laid out in the same order as the hanging wires',()=>{
  const wireOrder=WIRES.map(item=>item.id);
  assert.deepEqual(wireOrder,['wire-red','wire-yellow','wire-green']);
  assert.deepEqual(PORT_ORDER,['port-lan','port-hei','port-zi']);
  const wireLabels=wireOrder.map(id=>WIRES.find(item=>item.id===id).label);
  const portLabels=PORT_ORDER.map(id=>PORTS.find(item=>item.id===id).label);
  assert.notDeepEqual(wireLabels,portLabels);
  assert.ok(LAYOUT.ports['port-lan'].y>LAYOUT.ports['port-hei'].y);
});

test('fitted cameras keep every label and port inside the view',()=>{
  for(const aspect of [0.56,1,1.7]){
    const camera=new THREE.PerspectiveCamera();
    applyWireCamera(camera,aspect);
    const points=wirePuzzleTargets();
    for(const [name,xyz] of Object.entries(points)){
      assert.equal(isInView(camera,...xyz,0.98),true,`${name} should stay in view at aspect ${aspect}`);
    }
  }
});

test('the season 3 page opens this level without rewriting the season 2 level 7 entry or leaking the full mapping in the intro',()=>{
  const select=fs.readFileSync(new URL('../season3.html',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv7.html',import.meta.url),'utf8');
  const data=JSON.parse(fs.readFileSync(new URL('../lib/xiaoyan-knowledge.json',import.meta.url),'utf8'));
  const s3=data.find(item=>item.id==='season3-level-7');
  const s2=data.find(item=>item.id==='level-7');
  assert.match(select,/season3-lv7\.html/);
  assert.match(select,/接电线/);
  assert.match(select,/第1–5关已开放/);
  assert.match(select,/学做汤/);
  assert.match(page,/接电线/);
  assert.match(page,new RegExp(WIRE_BUILD_ID));
  assert.match(page,/开始接线/);
  assert.doesNotMatch(page,/红\s*→\s*黑|红色接到黑|答案：/);
  assert.match(page,/按住线头/);
  assert.doesNotMatch(page,/先点线头再点|选中线：/);
  assert.match(HINT_PLAYING,/按住线头/);
  assert.ok(s3);
  assert.match(s3.title,/第三季第7关/);
  assert.ok(!s3.keywords.includes('第7关'));
  assert.equal(s2.title,'第7关 · 安全常识');
  assert.match(s2.text,/选择答案/);
  assert.match(HINT_PLAYING,/不要只看线的颜色/);
});

test('stylesheet starts with :root and keeps start and dock controls out of the top edge',()=>{
  const css=fs.readFileSync(new URL('../season3-lv7.css',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../season3-lv7.html',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv7.js',import.meta.url),'utf8');
  assert.equal(css.trimStart().startsWith("'"),false);
  assert.match(css.split(/\n/,1)[0],/:root\s*\{/);
  assert.match(css,/button#start,button#again,button#retry[\s\S]*background(?:-color)?:\s*#c4452d/);
  assert.match(css,/-webkit-app-region:\s*no-drag/);
  assert.match(css,/--lv7-music-width/);
  assert.match(css,/\.fail-overlay/);
  const header=html.match(/<header>[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(header,/data-wire-action/);
  assert.match(page,/bindWireActions\(document,\s*onAction\)/);
  assert.match(page,/beginFailCinema/);
  assert.doesNotMatch(page,/showFailLater/);
  assert.match(html,/id="fail-cinema"/);
});

class FakeEl extends EventTarget{
  constructor(attrs={}){super();this.attrs={...attrs};this.textContent='';this.disabled=false;this.hidden=false;this.children=[];}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return Object.prototype.hasOwnProperty.call(this.attrs,k)?this.attrs[k]:null;}
  querySelectorAll(sel){
    const out=[];
    const walk=n=>{
      if(n!==this && sel==='[data-wire-action]' && n.getAttribute?.('data-wire-action')!=null)out.push(n);
      for(const c of n.children||[])walk(c);
    };
    walk(this);
    return out;
  }
  append(...n){this.children.push(...n);return this;}
}

test('dock no longer offers substitute wire or port buttons, and restart still binds',()=>{
  const html=fs.readFileSync(new URL('../season3-lv7.html',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv7.js',import.meta.url),'utf8');
  assert.doesNotMatch(html,/data-wire-action="select-wire"/);
  assert.doesNotMatch(html,/data-wire-action="choose-port"/);
  assert.match(html,/data-wire-action="restart"/);
  assert.match(page,/createManualWireDrag/);
  assert.match(page,/pickPort/);
  const root=new FakeEl();
  const restart=new FakeEl({'data-wire-action':'restart'});
  root.append(restart);
  let restarted=0;
  let now=1000;
  bindWireActions(root,action=>{if(action==='restart')restarted+=1;},()=>now);
  const down=new Event('pointerdown',{bubbles:true,cancelable:true});
  Object.defineProperty(down,'button',{value:0});
  down.preventDefault=()=>{};
  restart.dispatchEvent(down);
  restart.dispatchEvent(new Event('click',{bubbles:true,cancelable:true}));
  assert.equal(restarted,1);
  now+=WIRE_EVENT_DEDUP_MS+1;
  restart.dispatchEvent(down);
  assert.equal(restarted,2);
});

test('a real drag session connects only when the pointer is released on a ray-hit port',()=>{
  const game=createWireGame();
  const moves=[];
  const drag=createManualWireDrag(game,{
    onStart:id=>moves.push(['start',id]),
    onMove:(id,point,port)=>moves.push(['move',id,port]),
    onEnd:id=>moves.push(['end',id])
  });
  const start=drag.down({pointerId:7,hit:{type:'wire',id:'wire-red'}});
  assert.equal(start.ok,true);
  assert.equal(game.snapshot().draggingWire,'wire-red');
  drag.move({pointerId:7,point:{x:0,y:0.3,z:0},portHit:null});
  const empty=drag.up({pointerId:7,portHit:null});
  assert.equal(empty.reason,'empty-drop');
  assert.equal(game.snapshot().connections['wire-red'],undefined);
  assert.equal(game.snapshot().status,'playing');
  assert.deepEqual(moves.map(item=>item[0]),['start','move','end']);

  const again=createManualWireDrag(game);
  again.down({pointerId:8,hit:{type:'wire',id:'wire-red'}});
  const wrong=again.up({pointerId:8,portHit:{type:'port',id:'port-lan'}});
  assert.equal(wrong.reason,'wrong-connection');
  assert.equal(game.snapshot().status,'exploded');

  const fresh=createWireGame();
  const okDrag=createManualWireDrag(fresh);
  okDrag.down({pointerId:1,hit:{type:'wire',id:'wire-red'}});
  okDrag.up({pointerId:1,portHit:{type:'port',id:'port-hei'}});
  okDrag.down({pointerId:2,hit:{type:'wire',id:'wire-yellow'}});
  okDrag.up({pointerId:2,portHit:{type:'port',id:'port-zi'}});
  okDrag.down({pointerId:3,hit:{type:'wire',id:'wire-green'}});
  const won=okDrag.up({pointerId:3,portHit:{type:'port',id:'port-lan'}});
  assert.equal(won.won,true);
  const locked=okDrag.down({pointerId:4,hit:{type:'wire',id:'wire-red'}});
  assert.equal(locked.ok,false);
});

test('cancelling a drag snaps the wire back without exploding',()=>{
  const game=createWireGame();
  const drag=createManualWireDrag(game);
  drag.down({pointerId:3,hit:{type:'wire',id:'wire-yellow'}});
  const cancelled=drag.cancel({pointerId:3});
  assert.equal(cancelled.reason,'empty-drop');
  assert.equal(game.snapshot().status,'playing');
  assert.equal(game.snapshot().draggingWire,null);
  assert.equal(game.snapshot().connectedCount,0);
});

test('narrow and wide cameras keep labels in view, and a ray through a projected port hits that same port',()=>{
  const rect={left:0,top:0,width:390,height:780};
  for(const aspect of [0.5,0.56,1,1.7]){
    const camera=new THREE.PerspectiveCamera();
    applyWireCamera(camera,aspect);
    const points=wirePuzzleTargets();
    for(const [name,xyz] of Object.entries(points)){
      assert.equal(isInView(camera,...xyz,0.98),true,`${name} should stay in view at aspect ${aspect}`);
    }
    const through=dragThroughPoint();
    const screen=projectPointerFromWorld(camera,through.x,through.y,through.z,rect);
    const back=pointerOnDragPlane(camera,screen.clientX,screen.clientY,rect,through);
    assert.ok(back,`drag plane should hit at aspect ${aspect}`);
    assert.ok(Math.hypot(back.x-through.x,back.y-through.y,back.z-through.z)<0.08,`drag plane should stay consistent at aspect ${aspect}`);
    for(const [id,spot] of Object.entries(LAYOUT.ports)){
      const portScreen=projectPointerFromWorld(camera,spot.x,spot.y,spot.z,rect);
      const ray=rayFromPointer(camera,portScreen.clientX,portScreen.clientY,rect);
      const hit=pickPortByRay(ray.origin,ray.direction,{connections:{}});
      assert.ok(hit,`port ${id} should be pickable at aspect ${aspect}`);
      assert.equal(hit.id,id);
    }
  }
});

test('intro start button stays in a stacking context above the dock, header and theme music, and remains a visible CTA',()=>{
  const css=fs.readFileSync(new URL('../season3-lv7.css',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../season3-lv7.html',import.meta.url),'utf8');
  const page=fs.readFileSync(new URL('../season3-lv7.js',import.meta.url),'utf8');
  const music=fs.readFileSync(new URL('../lib/theme-music.mjs',import.meta.url),'utf8');
  const zOf=(source,pattern)=>{
    const match=source.match(pattern);
    assert.ok(match,String(pattern));
    return Number(match[1]);
  };
  const overlayZ=zOf(css,/\.overlay\{[^}]*z-index:(\d+)/);
  const headerZ=zOf(css,/header\{[^}]*z-index:(\d+)/);
  const dockZ=zOf(css,/\.dock\{[^}]*z-index:(\d+)/);
  const musicZ=zOf(music,/\.theme-music\{[^}]*z-index:(\d+)/);
  const startLocalZ=zOf(css,/button#start,button#again,button#retry\{[^}]*z-index:(\d+)/);
  assert.equal(musicZ,10000);
  assert.ok(overlayZ>headerZ,'overlay must sit above the header stacking context');
  assert.ok(overlayZ>dockZ,'overlay must sit above the dock stacking context');
  assert.ok(overlayZ>musicZ,'overlay must sit above the injected theme-music control');
  assert.ok(startLocalZ<headerZ,'a local #start z-index alone must not be treated as enough');
  assert.match(css,/\.overlay\{[^}]*isolation:\s*isolate/);
  assert.match(css,/\.card-body\{[^}]*overflow:\s*auto/);
  assert.match(css,/\.card-actions\{[^}]*flex:\s*none/);
  assert.match(css,/body:has\(\.overlay:not\(\[hidden\]\)\) \.dock,[^}]*pointer-events:\s*none/);
  assert.match(css,/body\.wire-overlay-open \.dock\{[^}]*pointer-events:\s*none/);
  assert.match(css,/body\.wire-overlay-open #game-theme-music\{[^}]*pointer-events:\s*none/);
  assert.match(css,/@media\(orientation:landscape\) and \(max-height:500px\)/);
  const intro=html.match(/<section id="intro"[\s\S]*?<\/section>/)[0];
  assert.match(intro,/<div class="card-body">/);
  assert.match(intro,/<div class="card-actions">[\s\S]*id="start"[\s\S]*<\/div>/);
  const bodyIndex=intro.indexOf('class="card-body"');
  const actionsIndex=intro.indexOf('class="card-actions"');
  const startIndex=intro.indexOf('id="start"');
  assert.ok(bodyIndex>=0&&actionsIndex>bodyIndex,'intro text must scroll in card-body above the CTA');
  assert.ok(startIndex>actionsIndex,'the start button must live in the non-scrolling card-actions');
  assert.match(html,/<body[^>]*class="[^"]*wire-overlay-open/);
  assert.match(page,/syncOverlayChrome/);
  assert.match(page,/classList\.toggle\('wire-overlay-open'/);
  assert.equal(WIRE_BUILD_ID,'wire-20261115k');
  assert.match(html,new RegExp(WIRE_BUILD_ID));
});

test('the cartoon nuke does not swallow wire tips or ports, and smoke sits on the visible body',()=>{
  assert.equal(LAYOUT.wires['wire-red'].start.x,-0.48);
  assert.equal(LAYOUT.wires['wire-yellow'].tip.x,-1.28);
  assert.equal(LAYOUT.wires['wire-green'].start.y,0.06);
  assert.equal(LAYOUT.ports['port-lan'].x,0.92);
  assert.equal(LAYOUT.ports['port-hei'].y,0.32);
  assert.equal(LAYOUT.ports['port-zi'].z,0.28);
  assert.equal(LAYOUT.nuke.radius,NUKE.radius);
  assert.equal(LAYOUT.nuke.bodyLength,0.72);
  for(const [id,spot] of Object.entries(LAYOUT.wires)){
    assert.equal(isInsideNukeBody(spot.tip),false,`${id} tip must stay pickable outside the body`);
    assert.equal(isInsideNukeBody(spot.start),false,`${id} start stays just outside the rounded body`);
  }
  for(const [id,spot] of Object.entries(LAYOUT.ports)){
    assert.equal(isInsideNukeBody(spot),false,`${id} must stay clear of the nuke body`);
  }
  const n=LAYOUT.nuke;
  const left=n.x-n.radius;
  const right=n.x+n.radius;
  assert.ok(LAYOUT.wires['wire-red'].start.x<left);
  assert.ok(LAYOUT.ports['port-lan'].x>right);
  assert.ok(LAYOUT.ports['port-hei'].x>right);
  assert.ok(LAYOUT.ports['port-zi'].x>right);
});

test('narrow and wide cameras keep the nuke extents and drag targets inside the view',()=>{
  const extra=nukeExtentPoints();
  for(const aspect of [9/16,3/4,1,16/9]){
    const camera=new THREE.PerspectiveCamera();
    applyWireCamera(camera,aspect);
    for(const [name,xyz] of Object.entries({...wirePuzzleTargets(),...extra})){
      assert.equal(isInView(camera,...xyz,0.98),true,`${name} should stay in view at aspect ${aspect}`);
    }
  }
});
