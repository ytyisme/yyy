import {createSnakeGame, SNAKE_BUILD_ID} from './lib/snake.mjs?v=snake-20261125d';
import {createSnakeView} from './lib/snake-view.mjs?v=snake-20261125d';
import {createSnakeInput} from './lib/snake-input.mjs?v=snake-20261125d';
import {createSnakeNet} from './lib/snake-net.mjs?v=snake-20261125d';
import {createSkinEditor, loadSavedSkin, saveSkin} from './lib/snake-skin.mjs?v=snake-20261125d';

const $ = id => document.getElementById(id);
const canvas = $('view');
const game = createSnakeGame();
const view = createSnakeView(canvas);
const input = createSnakeInput(canvas, {stick: $('stick'), knob: $('stick-knob'), boostBtn: $('boost-btn')});
const net = createSnakeNet();
const OFFLINE_PAUSE_COPY = '离线暂停会冻结场地、电脑蛇和重生计时，继续后从原来的位置恢复，长度和积分保持不变。';
const ONLINE_PAUSE_COPY = '联机暂停只作用在你自己身上，不会让其他玩家一起停下。你的蛇已暂时离开场地：不会挡路、不会掉豆，也不能吃豆或刷分。长度、积分和皮肤由服务器保存，继续后会在安全位置以原来的长度出现。进度只存在当前这次连接里，大约 8 秒没有联络或服务器重启后不会保留。';

let editor = null;
let usingServer = false;
let raf = 0;
let last = 0;
let playing = false;
let syncing = false;
let wantPaused = false;
let pausing = false;
let savedSkin = null;
let savedName = '你';

function stamp(){
  const el = $('build-stamp');
  if(el) el.textContent = '版本 ' + SNAKE_BUILD_ID;
  const play = $('play-build');
  if(play) play.textContent = SNAKE_BUILD_ID;
}

function text(el, value){ if(el) el.textContent = value; }

function setPauseStatus(message){
  const el = $('pause-status');
  if(!el) return;
  if(!message){ el.hidden = true; el.textContent = ''; return; }
  el.hidden = false;
  el.textContent = message;
}

function setPauseButtons(paused){
  for(const id of ['pause-btn', 'hud-pause']){
    const btn = $(id);
    if(!btn) continue;
    btn.hidden = false;
    btn.textContent = paused ? '继续' : '暂停';
    btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    btn.disabled = pausing;
  }
}

function showPauseOverlay(show, copy){
  const overlay = $('pause-overlay');
  if(overlay) overlay.hidden = !show;
  if(copy) text($('pause-copy'), copy);
  setPauseButtons(show);
  input.setPaused(show);
}

function currentSkin(){
  try{
    if(editor) return editor.getSkin();
  }catch{}
  return (game.state.you && game.state.you.skin) || loadSavedSkin();
}

function serverKeepsPauseLength(data){
  return !!(data && data.world && data.world.pauseKeepLength);
}

function applyServerPause(data){
  const paused = !!(data && (data.paused || (data.you && data.you.paused)));
  wantPaused = paused;
  if(game.state) game.state.paused = paused;
  if(paused){
    showPauseOverlay(true, ONLINE_PAUSE_COPY);
    const score = data.you && data.you.score;
    setPauseStatus(score != null ? ('已暂停，当前长度积分 ' + Math.floor(score) + ' 已由服务器保存。') : '');
  }else{
    showPauseOverlay(false);
    setPauseStatus('');
    last = 0;
  }
}

async function requestPause(on){
  if(!playing || pausing) return;
  const next = !!on;
  if(next === wantPaused) return;
  pausing = true;
  setPauseButtons(next);
  try{
    if(!usingServer){
      wantPaused = next;
      game.setPaused(wantPaused);
      showPauseOverlay(wantPaused, OFFLINE_PAUSE_COPY);
      setPauseStatus(wantPaused ? '已暂停，长度和积分保持不变。' : '');
      last = 0;
      return;
    }
    if(!serverKeepsPauseLength(game.state.world ? {world: game.state.world} : {world: game.snapshot().world})){
      setPauseStatus('当前游戏服务器还不能在联机暂停时保留长度。这次不会让你退出场地，以免长度被清零。需要升级并重载游戏服务器后，才能使用保留长度的联机暂停。');
      wantPaused = false;
      showPauseOverlay(false);
      return;
    }
    setPauseStatus(next ? '正在暂停并保存长度…' : '正在恢复原来的长度…');
    const inp = input.read(game.state.you ? game.state.you.heading : 0);
    const data = await net.sync({heading: inp.heading, boost: false, paused: next});
    if(data && data.ok && serverKeepsPauseLength(data)){
      game.applyRemote(data);
      applyServerPause(data);
      if(next && !(data.paused || (data.you && data.you.paused))){
        wantPaused = false;
        showPauseOverlay(false);
        setPauseStatus('当前游戏服务器还不能在联机暂停时保留长度。这次不会让你退出场地，以免长度被清零。需要升级并重载游戏服务器后，才能使用保留长度的联机暂停。');
      }
    }else if(data && data.ok){
      game.applyRemote(data);
      wantPaused = false;
      showPauseOverlay(false);
      setPauseStatus('当前游戏服务器还不能在联机暂停时保留长度。这次不会让你退出场地，以免长度被清零。需要升级并重载游戏服务器后，才能使用保留长度的联机暂停。');
    }else{
      setPauseStatus('暂停操作失败：' + ((data && data.error) || '请再试一次') + '。长度未被退出清零。');
      wantPaused = !next ? wantPaused : false;
      if(!wantPaused) showPauseOverlay(false);
    }
  }catch(error){
    setPauseStatus('暂停操作失败：' + (error && error.message ? error.message : '请再试一次') + '。不会用退出代替暂停。');
    if(next){ wantPaused = false; showPauseOverlay(false); }
  }finally{
    pausing = false;
    setPauseButtons(wantPaused);
  }
}

function renderHud(snap){
  const you = snap.you;
  const paused = !!(wantPaused || snap.paused || (you && you.paused));
  text($('score-hud'), (paused ? '已暂停 · ' : '') + '长度 ' + Math.floor(you && you.score ? you.score : 0));
  if(!$('pause-status') || $('pause-status').hidden) text($('net-text'), snap.netNote || '');
  const death = $('death-banner');
  if(death){
    const dead = you && !you.alive && !paused;
    death.hidden = !dead;
    if(dead) death.textContent = '倒下了，' + (you.respawnIn>0 ? you.respawnIn.toFixed(1)+' 秒后重新出现。' : '即将重新出现。');
  }
  const list = $('rank-hud');
  if(list){
    list.replaceChildren();
    for(const row of snap.ranking || []){
      const li = document.createElement('li');
      li.className = row.id === (you && you.id) ? 'self' : (row.kind === 'npc' ? 'npc' : 'player');
      if(row.paused) li.classList.add('paused');
      const a = document.createElement('span');
      a.textContent = row.place + ' · ' + row.name + (row.paused ? '（暂停）' : '');
      const b = document.createElement('span');
      b.textContent = String(row.score);
      li.append(a,b);
      list.append(li);
    }
  }
}

async function connect(){
  try{
    const skin = currentSkin();
    savedSkin = skin;
    const joined = await net.join({name:'你', skin});
    if(joined && joined.ok){
      usingServer = true;
      game.applyRemote(joined);
      return;
    }
    usingServer = false;
    game.markOffline(joined && joined.error ? ('无法加入：' + joined.error + '。当前离线，电脑蛇不是在线玩家。') : '无法连接服务器。当前离线，电脑蛇不是在线玩家。');
    if(wantPaused){ game.setPaused(true); showPauseOverlay(true, OFFLINE_PAUSE_COPY); }
  }catch{
    usingServer = false;
    game.markOffline('无法连接服务器。当前离线，电脑蛇不是在线玩家。');
    if(wantPaused){ game.setPaused(true); showPauseOverlay(true, OFFLINE_PAUSE_COPY); }
  }
}

async function pump(){
  if(!usingServer || !playing || syncing) return;
  syncing = true;
  try{
    const inp = input.read(game.state.you ? game.state.you.heading : 0);
    const data = await net.sync({heading: inp.heading, boost: wantPaused ? false : inp.boost, paused: wantPaused});
    if(data && data.ok){
      game.applyRemote(data);
      if(wantPaused || (data.you && data.you.paused) || data.paused) applyServerPause(data);
    }else{
      usingServer = false;
      game.markOffline('连接中断。当前离线，电脑蛇不是在线玩家。暂停进度若还没同步到本机离线场，则只保留离线冻结后的状态。');
      if(wantPaused){ game.setPaused(true); showPauseOverlay(true, OFFLINE_PAUSE_COPY); }
    }
  }catch{
    usingServer = false;
    game.markOffline('连接中断。当前离线，电脑蛇不是在线玩家。暂停进度若还没同步到本机离线场，则只保留离线冻结后的状态。');
    if(wantPaused){ game.setPaused(true); showPauseOverlay(true, OFFLINE_PAUSE_COPY); }
  }finally{
    syncing = false;
  }
}

function loop(ts){
  raf = requestAnimationFrame(loop);
  if(!playing) return;
  const now = ts/1000;
  const dt = Math.min(0.05, last ? now-last : 0.016);
  last = now;
  const inp = input.read(game.state.you ? game.state.you.heading : 0);
  if(game.state.you && !wantPaused){ game.state.you.want = inp.heading; game.state.you.boost = inp.boost; }
  if(!wantPaused) game.tick(dt, inp);
  const snap = game.snapshot();
  view.render(snap);
  renderHud(snap);
}

function showStick(on){
  const stick = $('stick');
  if(!stick) return;
  stick.hidden = !on;
  stick.setAttribute('aria-hidden', on ? 'false' : 'true');
  const toggle = $('stick-toggle');
  if(toggle) toggle.textContent = on ? '隐藏摇杆' : '显示摇杆';
  input.refreshPreferStick();
}

function start(){
  try{ if(editor) saveSkin(editor.getSkin()); }catch{}
  if(editor) game.setSkin(editor.getSkin());
  savedSkin = currentSkin();
  $('intro').hidden = true;
  document.body.classList.remove('snake-overlay-open');
  $('controls').hidden = false;
  const hud = $('hud-pause');
  if(hud) hud.hidden = false;
  showStick(true);
  playing = true;
  setPauseButtons(false);
  view.resize();
  connect();
}

function onPauseToggle(event){
  event?.preventDefault?.();
  requestPause(!wantPaused);
}

stamp();
editor = createSkinEditor($('skin-editor'), skin => game.setSkin(skin));
$('start').addEventListener('click', start);
$('pause-btn').addEventListener('click', onPauseToggle);
$('hud-pause').addEventListener('click', onPauseToggle);
$('resume-btn').addEventListener('click', event => { event.preventDefault(); requestPause(false); });
$('stick-toggle').addEventListener('click', () => showStick($('stick').hidden));
window.addEventListener('keydown', event => {
  if(!playing) return;
  if(event.target && ['INPUT','TEXTAREA'].includes(event.target.tagName)) return;
  if(event.code === 'Escape' || event.code === 'KeyP'){
    event.preventDefault();
    requestPause(!wantPaused);
  }
});
window.addEventListener('resize', () => { view.resize(); input.refreshPreferStick(); });
window.addEventListener('orientationchange', () => { view.resize(); input.refreshPreferStick(); });
window.addEventListener('pagehide', () => { if(usingServer) net.leave(); });
setInterval(pump, 80);
raf = requestAnimationFrame(loop);
