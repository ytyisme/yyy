import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  WASH_BUILD_ID,
  FAUCET_EVENT_DEDUP_MS,
  bindFaucetControls,
  syncFaucetButtons,
  faucetFeedback,
  faucetButtonLabel
} from '../lib/wash-berries-faucet-ui.mjs';
import {createWashGame, planFaucetClick} from '../lib/wash-berries.mjs';

class FakeElement extends EventTarget{
  constructor(attrs={}){
    super();
    this.attrs={...attrs};
    this.textContent='';
    this.children=[];
  }
  setAttribute(name,value){this.attrs[name]=String(value);}
  getAttribute(name){return Object.prototype.hasOwnProperty.call(this.attrs,name)?this.attrs[name]:null;}
  hasAttribute(name){return Object.prototype.hasOwnProperty.call(this.attrs,name);}
  matches(selector){
    return selector==='[data-faucet-toggle]' && this.hasAttribute('data-faucet-toggle');
  }
  querySelectorAll(selector){
    const found=[];
    const walk=node=>{
      if(node!==this && node.matches?.(selector))found.push(node);
      for(const child of node.children||[])walk(child);
    };
    walk(this);
    return found;
  }
  append(...nodes){
    this.children.push(...nodes);
    return this;
  }
}

function dispatch(target,type,{button=0}={}){
  const event=new Event(type,{bubbles:true,cancelable:true});
  Object.defineProperty(event,'button',{value:button,configurable:true});
  let defaultPrevented=false;
  let stopped=false;
  event.preventDefault=()=>{defaultPrevented=true;};
  event.stopPropagation=()=>{stopped=true;};
  target.dispatchEvent(event);
  return {event,defaultPrevented,stopped};
}

function makeRoot(){
  const root=new FakeElement();
  const header=new FakeElement({'data-faucet-toggle':'','id':'faucet'});
  header.textContent=faucetButtonLabel(false);
  const dock=new FakeElement({'data-faucet-toggle':'','id':'faucet-dock'});
  dock.textContent=faucetButtonLabel(false);
  root.append(header,dock);
  return {root,header,dock};
}

test('pointerdown on a faucet control activates the handler and the following click is ignored',()=>{
  const {root,header,dock}=makeRoot();
  const activations=[];
  let now=1000;
  bindFaucetControls(root,()=>activations.push('on'),()=>now);
  const down=dispatch(header,'pointerdown');
  assert.equal(activations.length,1);
  assert.equal(down.defaultPrevented,true);
  const click=dispatch(header,'click');
  assert.equal(activations.length,1,'the trailing click must not toggle twice');
  assert.equal(click.defaultPrevented,true);
  now+=FAUCET_EVENT_DEDUP_MS+1;
  dispatch(dock,'pointerdown');
  assert.equal(activations.length,2);
});

test('a click without pointerdown still activates the faucet once',()=>{
  const {root,header}=makeRoot();
  let count=0;
  bindFaucetControls(root,()=>count+=1,()=>2000);
  dispatch(header,'click');
  dispatch(header,'click');
  assert.equal(count,1);
});

test('binding both header and dock buttons keeps their labels and aria state in sync',()=>{
  const {root,header,dock}=makeRoot();
  const game=createWashGame();
  bindFaucetControls(root,()=>{
    const plan=planFaucetClick({introOpen:false,faucetOn:game.snapshot().faucetOn});
    game.setFaucet(plan.faucetOn);
    syncFaucetButtons(root, game.snapshot().faucetOn);
  },()=>3000);
  dispatch(header,'pointerdown');
  assert.equal(game.snapshot().faucetOn,true);
  assert.equal(header.textContent,'水龙头：开');
  assert.equal(dock.textContent,'水龙头：开');
  assert.equal(header.getAttribute('aria-pressed'),'true');
  assert.equal(dock.getAttribute('aria-pressed'),'true');
  assert.equal(faucetFeedback(true),'水龙头已打开，水正从画面顶端流下来。');
});

test('the page binds the shared faucet controls and no longer relies on a lone click listener',()=>{
  const page=fs.readFileSync(new URL('../season3-lv5.js',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../season3-lv5.html',import.meta.url),'utf8');
  const css=fs.readFileSync(new URL('../season3-lv5.css',import.meta.url),'utf8');
  assert.match(page,/bindFaucetControls\(document,\s*onFaucetClick\)/);
  assert.doesNotMatch(page,/\$\('faucet'\)\.addEventListener\('click'/);
  assert.match(page,/\$\('start'\)\.addEventListener\('click',\(\)=>startRound\(\)\)/);
  assert.match(html,/id="faucet"[^>]*data-faucet-toggle/);
  assert.match(html,/id="faucet-dock"[^>]*data-faucet-toggle/);
  assert.match(html,/id="build-stamp"/);
  assert.match(html,new RegExp(WASH_BUILD_ID));
  assert.match(html,/season3-lv5\.js\?v=wash-20261114c/);
  assert.match(css,/-webkit-app-region:\s*no-drag/);
  assert.match(css,/#faucet-dock/);
  assert.match(css,/@media\(display-mode:standalone\)/);
  const header=css.match(/header\{[^}]*z-index:(\d+)/);
  const overlay=css.match(/\.overlay\{[^}]*z-index:(\d+)/);
  assert.ok(Number(header[1])>Number(overlay[1]));
  const canvasHandler=page.match(/function onPointerDown\([\s\S]*?\n\}/);
  assert.ok(canvasHandler);
  assert.match(canvasHandler[0],/canvas\.setPointerCapture/);
  assert.doesNotMatch(canvasHandler[0],/data-faucet-toggle/);
});
