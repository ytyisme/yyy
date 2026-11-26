import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  BASE_SEGMENTS, BEAN_TARGET, BOOST_DRAIN, BOOST_SPEED, HEAD_RADIUS,
  MAX_HUMANS, SEGMENT_GAP, SKIN_H, SKIN_MAX_COLORS, SKIN_MAX_JSON, SKIN_W,
  SNAKE_BUILD_ID, STORAGE_KEY, TIMEOUT, TURN_RATE, VIEW_RADIUS, WORLD_RADIUS,
  BASE_SPEED, BEAN_RADIUS, RESPAWN_WAIT
} from '../lib/snake-const.mjs';
import {colorAt, defaultSkin, loadSavedSkin, saveSkin, validateSkin} from '../lib/snake-skin.mjs';
import {createSnakeGame} from '../lib/snake.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = name => readFileSync(join(root, name), 'utf8');

test('build id and shared constants match the Python service', () => {
  assert.equal(SNAKE_BUILD_ID, 'snake-20261125d');
  const py = read('snake_service.py');
  const expect = {
    WORLD_RADIUS: 1100, BEAN_TARGET: 900, MAX_HUMANS: 16, TIMEOUT: 8,
    BASE_SPEED: 140, BOOST_SPEED: 210, TURN_RATE: 3.6, SEGMENT_GAP: 10,
    BASE_SEGMENTS: 12, HEAD_RADIUS: 8, BEAN_RADIUS: 5, VIEW_RADIUS: 720,
    SKIN_W: 32, SKIN_H: 16, SKIN_MAX_COLORS: 16, SKIN_MAX_JSON: 4096,
    RESPAWN_WAIT: 1.6, BOOST_DRAIN: 4.2
  };
  for(const [key, value] of Object.entries(expect)){
    assert.equal({
      WORLD_RADIUS, BEAN_TARGET, MAX_HUMANS, TIMEOUT, BASE_SPEED, BOOST_SPEED,
      TURN_RATE, SEGMENT_GAP, BASE_SEGMENTS, HEAD_RADIUS, BEAN_RADIUS, VIEW_RADIUS,
      SKIN_W, SKIN_H, SKIN_MAX_COLORS, SKIN_MAX_JSON, RESPAWN_WAIT, BOOST_DRAIN
    }[key], value, key);
    const re = new RegExp(`${key}\\s*=\\s*([0-9.]+)`);
    const m = py.match(re);
    assert.ok(m, 'missing ' + key);
    assert.equal(Number(m[1]), value, 'python ' + key);
  }
});

test('skin validation rejects illegal and oversized drawings, save stays in localStorage', () => {
  const ok = defaultSkin();
  assert.equal(ok.w, 32);
  assert.equal(ok.cells.length, 32 * 16);
  const clean = validateSkin({...ok, colors: ['#AABBCC'] , cells: '0'.repeat(512)});
  assert.equal(clean.colors[0], '#aabbcc');
  assert.throws(() => validateSkin({w: 8, h: 8, colors: ['#ffffff'], cells: '0'.repeat(64)}));
  assert.throws(() => validateSkin({...ok, colors: ['red']}));
  assert.throws(() => validateSkin({...ok, cells: '9'.repeat(512)}));
  const huge = {...ok, pad: 'z'.repeat(SKIN_MAX_JSON)};
  assert.throws(() => validateSkin(huge));
  const store = new Map();
  globalThis.localStorage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
  };
  const saved = saveSkin({...ok, colors: ['#123456'], cells: '0'.repeat(512)});
  assert.equal(store.get(STORAGE_KEY).includes('#123456'), true);
  assert.equal(loadSavedSkin().colors[0], '#123456');
  assert.equal(saved.colors[0], '#123456');
  assert.ok(colorAt(ok, 0, 0).startsWith('#'));
});

test('offline arena uses labeled computer snakes, never pretends to be online', () => {
  const game = createSnakeGame();
  const snap = game.snapshot();
  assert.equal(snap.online, false);
  assert.equal(snap.offline, true);
  assert.match(snap.netNote, /离线/);
  assert.equal(snap.peers.length, 3);
  assert.ok(snap.peers.every(p => p.kind === 'npc'));
  const ranks = game.snapshot().ranking.length ? game.snapshot().ranking : (game.tick(0.016, {heading:0,boost:false}), game.snapshot().ranking);
  game.tick(0.016, {heading: 0, boost: false});
  const ranked = game.snapshot().ranking;
  assert.ok(ranked.some(r => String(r.name).includes('电脑蛇')));
  assert.ok(!ranked.some(r => r.kind === 'npc' && !String(r.name).includes('电脑蛇')));
});

test('local eat grows the snake; a bean is removed once', () => {
  const game = createSnakeGame();
  const you = game.state.you;
  you.x = 10; you.y = 10; you.body[0] = {x:10,y:10};
  const reach = 40;
  for(let i = game.state.beans.length - 1; i >= 0; i--){
    const b = game.state.beans[i];
    if(Math.hypot(you.x - b.x, you.y - b.y) <= reach) game.state.beans.splice(i, 1);
  }
  const before = you.score;
  game.state.beans.push({id: 4243, x: you.x, y: you.y, v: 3});
  assert.equal(game.state.beans.filter(b => b.id === 4243).length, 1);
  game.tick(0.016, {heading: you.heading, boost: false});
  assert.equal(you.score, before + 3);
  assert.equal(game.state.beans.filter(b => b.id === 4243).length, 0);
  game.tick(0.016, {heading: you.heading, boost: false});
  assert.ok(you.body.length >= BASE_SEGMENTS);
  assert.equal(you.body.length, BASE_SEGMENTS + Math.floor(you.score * 0.65));
});

test('local death drops beans and later respawns at base length', () => {
  const game = createSnakeGame();
  const you = game.state.you;
  you.score = 20;
  you.body = Array.from({length: BASE_SEGMENTS + 13}, (_, i) => ({x: you.x - i * 10, y: you.y}));
  // drive into the wall
  you.x = WORLD_RADIUS; you.y = 0; you.heading = 0; you.want = 0; you.alive = true;
  game.tick(0.05, {heading: 0, boost: false});
  assert.equal(you.alive, false);
  assert.equal(you.score, 0);
  const t0 = performance.now();
  // busy-wait not needed: respawn uses performance.now vs deadAt set in kill
  you.deadAt = performance.now()/1000 - RESPAWN_WAIT - 0.05;
  game.tick(0.05, {heading: 0, boost: false});
  assert.equal(you.alive, true);
  assert.equal(you.body.length, BASE_SEGMENTS);
  assert.ok(t0);
});

test('remote snapshot applies other players and leaves offline mode', () => {
  const game = createSnakeGame();
  game.applyRemote({
    ok: true,
    playerId: 'p1',
    online: 2,
    onlineNote: '已联机，场上 2 名真实玩家。',
    you: {id:'p1', name:'你', kind:'player', x:1, y:2, heading:0, alive:true, score:4, body:[], skin: defaultSkin()},
    peers: [{id:'p2', name:'乙', kind:'player', x:9, y:8, heading:1, alive:true, score:6, skin: defaultSkin(), body:[]}],
    beans: [{id:1,x:0,y:0,v:1}],
    ranking: [{place:1,id:'p2',name:'乙',score:6,kind:'player'}],
    world: {radius: WORLD_RADIUS}
  });
  const snap = game.snapshot();
  assert.equal(snap.online, true);
  assert.equal(snap.offline, false);
  assert.equal(snap.peers[0].name, '乙');
  assert.match(snap.netNote, /已联机/);
  game.markOffline('连接中断。当前离线，电脑蛇不是在线玩家。');
  assert.equal(game.snapshot().offline, true);
  assert.match(game.snapshot().netNote, /离线/);
  assert.ok(game.snapshot().peers.every(p => p.kind === 'npc'));
});

test('page and input markup support mouse, keyboard and touch', () => {
  const html = read('season3-lv11.html');
  const css = read('season3-lv11.css');
  const js = read('season3-lv11.js');
  const inputSrc = read('lib/snake-input.mjs');
  const skinSrc = read('lib/snake-skin.mjs');
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /id="boost-btn"/);
  assert.match(html, /id="pause-btn"/);
  assert.match(html, /id="hud-pause"/);
  assert.match(html, /id="stick-toggle"/);
  assert.match(html, /id="pause-status"/);
  assert.match(html, /id="stick"/);
  assert.match(html, /id="pause-overlay"/);
  assert.match(css, /\.stick\{display:block/);
  assert.match(css, /\.stick\[hidden\]\{display:none !important\}|\.stick\[hidden\]\{display:none!important\}/);
  assert.doesNotMatch(css, /pointer:\s*coarse[\s\S]*\.stick/);
  assert.doesNotMatch(css, /\.stick\{display:none/);
  assert.match(js, /pauseKeepLength/);
  assert.match(js, /不会让你退出场地，以免长度被清零/);
  assert.doesNotMatch(js, /withdrawForPause|rejoinAfterPause/);
  assert.match(html, /id="skin-editor"/);
  assert.match(html, /WASD/);
  assert.match(html, /Esc/);
  assert.match(html, /电脑蛇/);
  assert.match(html, /不会让其他玩家一起停下/);
  assert.match(css, /touch-action:\s*none/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(js, /createSkinEditor/);
  assert.match(inputSrc, /touchstart/);
  assert.match(inputSrc, /keydown/);
  assert.match(inputSrc, /mousedown|pointer|mousemove/);
  assert.match(skinSrc, /touchstart/);
  assert.match(skinSrc, /保存到本机/);
  assert.doesNotMatch(html, /slither\.io/i);
});

test('desktop keyboard and touch pointer both steer', async () => {
  const events = {};
  const canvasEvents = {};
  const boostEvents = {};
  const canvas = {
    addEventListener(type, fn){ (canvasEvents[type] ||= []).push(fn); },
    getBoundingClientRect(){ return {left: 0, top: 0, width: 200, height: 200, right:200, bottom:200}; }
  };
  const boostBtn = { addEventListener(type, fn){ (boostEvents[type] ||= []).push(fn); } };
  globalThis.window = {
    addEventListener(type, fn){ (events[type] ||= []).push(fn); }
  };
  globalThis.document = {
    getElementById(id){ return id === 'boost-btn' ? boostBtn : null; }
  };
  const {createSnakeInput} = await import('../lib/snake-input.mjs?input=1');
  const input = createSnakeInput(canvas);
  for(const fn of events.keydown || []) fn({code:'KeyD', preventDefault(){}});
  let reading = input.read(0);
  assert.ok(Math.abs(reading.heading) < 1e-6, 'D should point east, got ' + reading.heading);
  for(const fn of events.keyup || []) fn({code:'KeyD'});
  for(const fn of canvasEvents.touchstart || []) fn({
    touches: [{clientX: 200, clientY: 100}],
    preventDefault(){},
  });
  reading = input.read(0);
  assert.ok(reading.heading > -0.2 && reading.heading < 0.2, 'touch right of center, got ' + reading.heading);
  for(const fn of boostEvents.touchstart || []) fn({preventDefault(){}});
  assert.equal(input.read(0).boost, true);
  for(const fn of boostEvents.touchend || []) fn({});
  assert.equal(input.read(0).boost, false);
});

test('season 3 only opens slot 11 and keeps 9-10', () => {
  const grid = read('season3.html');
  assert.match(grid, /href="season3-lv11.html"/);
  assert.match(grid, /href="season3-lv10.html"/);
  assert.match(grid, /href="season3-lv9.html"/);
  assert.match(grid, /第11关为贪吃蛇对战/);
  assert.equal([...grid.matchAll(/href="season3-lv11.html"/g)].length, 1);
});


test('offline pause freezes movement and respawn timers, and can resume', () => {
  const game = createSnakeGame();
  const you = game.state.you;
  you.x = 0; you.y = 80; you.heading = 0; you.want = 0; you.alive = true;
  const x0 = you.x;
  game.setPaused(true);
  game.tick(0.2, {heading: 0, boost: false});
  assert.equal(you.x, x0);
  assert.equal(game.snapshot().paused, true);
  game.setPaused(false);
  game.tick(0.2, {heading: 0, boost: false});
  assert.ok(you.x > x0 + 10);
  game.setPaused(true);
  game.setPaused(false);
  const x1 = you.x;
  game.tick(0.05, {heading: 0, boost: false});
  assert.ok(you.x > x1);

  you.alive = false;
  you.deadAt = performance.now()/1000 - 1.5;
  you.body = [];
  you.score = 0;
  game.setPaused(true);
  game.state.pauseStarted = performance.now()/1000 - 2;
  game.setPaused(false);
  game.tick(0.05, {heading: 0, boost: false});
  assert.equal(you.alive, false);
});

test('virtual stick steers, ignores deadzone, keeps heading on release or cancel, and ignores input while paused', async () => {
  const events = {};
  const canvasEvents = {};
  const stickEvents = {};
  const canvas = {
    addEventListener(type, fn){ (canvasEvents[type] ||= []).push(fn); },
    getBoundingClientRect(){ return {left:0,top:0,width:200,height:200,right:200,bottom:200}; }
  };
  const knob = { style: {} };
  const stick = {
    hidden: false,
    style: {},
    addEventListener(type, fn){ (stickEvents[type] ||= []).push(fn); },
    setPointerCapture(){},
    getBoundingClientRect(){ return {left:0,top:0,width:120,height:120,right:120,bottom:120}; }
  };
  globalThis.window = {
    addEventListener(type, fn){ (events[type] ||= []).push(fn); },
    matchMedia: () => ({matches: true})
  };
  globalThis.document = { getElementById(){ return null; } };
  const {createSnakeInput} = await import('../lib/snake-input.mjs?stick=1');
  const input = createSnakeInput(canvas, {stick, knob, forceStick:true});
  input.setPreferStick(true);
  const start = (stickEvents.touchstart || [])[0];
  const move = (stickEvents.touchmove || [])[0];
  const end = (stickEvents.touchend || [])[0];
  const cancel = (stickEvents.touchcancel || [])[0];
  assert.ok(start && move && end && cancel, 'stick listeners');

  const touch = (x,y,id=1)=>({identifier:id, clientX:x, clientY:y});
  const ev = (x,y,id=1, extra={}) => ({
    touches: extra.touches ?? [touch(x,y,id)],
    changedTouches: [touch(x,y,id)],
    preventDefault(){}
  });
  start(ev(110, 60));
  let reading = input.read(1.2);
  assert.ok(Math.abs(reading.heading) < 0.2, 'drag right, got ' + reading.heading);
  const held = reading.heading;
  end(ev(110, 60, 1, {touches:[]}));
  reading = input.read(1.2);
  assert.equal(reading.heading, held);
  assert.equal(knob.style.transform, 'translate(0px, 0px)');

  input.state.stickHeading = null;
  start(ev(66, 60));
  reading = input.read(0.5);
  assert.equal(reading.heading, 0.5);
  end(ev(66, 60, 1, {touches:[]}));

  start(ev(60, 10));
  reading = input.read(0);
  assert.ok(reading.heading < -1, 'drag up, got ' + reading.heading);
  const up = reading.heading;
  cancel(ev(60, 10, 1, {touches:[]}));
  assert.equal(input.read(0).heading, up);
  assert.equal(input.state.stickId, null);

  input.setPaused(true);
  const before = input.state.stickHeading;
  start(ev(110, 60));
  assert.equal(input.state.stickId, null);
  assert.equal(input.state.stickHeading, before);
  assert.equal(input.read(0).boost, false);
  input.setPaused(false);
});

test('skin editor and stick bind different targets', () => {
  const skinSrc = read('lib/snake-skin.mjs');
  const inputSrc = read('lib/snake-input.mjs');
  const pageSrc = read('season3-lv11.js');
  assert.match(skinSrc, /canvas\.addEventListener\('touchstart'/);
  assert.match(inputSrc, /stick\.addEventListener\('touchstart'/);
  assert.match(pageSrc, /KeyP/);
  assert.match(pageSrc, /Escape/);
  assert.doesNotMatch(skinSrc, /getElementById\('stick'\)/);
});

test('offline pause keeps score and length', () => {
  const game = createSnakeGame();
  const you = game.state.you;
  you.score = 20;
  you.body = Array.from({length: BASE_SEGMENTS + 13}, (_, i) => ({x: you.x - i * 10, y: you.y}));
  const len = you.body.length;
  const score = you.score;
  game.setPaused(true);
  game.tick(0.2, {heading: 0, boost: false});
  assert.equal(you.score, score);
  assert.equal(you.body.length, len);
  game.setPaused(false);
  game.tick(0.05, {heading: 0, boost: false});
  assert.equal(you.score, score);
});
