import {createRaceGame, RACE_BUILD_ID, PHASE} from './lib/race.mjs';
import {createRaceView} from './lib/race-view.mjs';
import {createRaceInput} from './lib/race-input.mjs';
import {createRaceNet} from './lib/race-net.mjs';

const $ = id => document.getElementById(id);
const canvas = $('view');
const game = createRaceGame();
let view = null;
let input = null;
let raf = 0;
let last = 0;
let net = null;
let usingServer = false;

function stamp(){
  const el = $('build-stamp');
  if(el) el.textContent = '版本 ' + RACE_BUILD_ID;
}

function showRenderError(error){
  const box = $('intro-error');
  if(!box) return;
  box.hidden = false;
  box.textContent = error && error.message
    ? ('3D 画面无法启动：' + String(error.message) + '。请换用支持 WebGL 的浏览器，并打开硬件加速后再试。')
    : '3D 画面无法启动。请换用支持 WebGL 的浏览器，并打开硬件加速后再试。';
}

function size(){
  view?.resize();
}

function renderRanks(snap){
  const list = $('rank-hud');
  if(!list) return;
  list.innerHTML = '';
  for(const row of snap.ranking || []){
    const li = document.createElement('li');
    li.className = row.id === snap.localId ? 'self' : (row.kind === 'npc' ? 'npc' : 'player');
    const name = row.kind === 'npc' ? row.name : (row.id === snap.localId ? '你' : row.name);
    const extra = row.finished ? '完赛' : '';
    li.innerHTML = '<span class="place">' + row.place + '</span><span>' + name + '</span><span>' + extra + '</span>';
    list.appendChild(li);
  }
}

function renderHud(snap){
  const speed = $('speed-hud');
  if(speed) speed.textContent = snap.speedText;
  const hint = $('hint');
  if(hint) hint.textContent = snap.hint;
  const count = $('countdown');
  if(count){
    if(snap.phase === PHASE.countdown){
      count.hidden = false;
      count.textContent = snap.countdownLeft > 0 ? String(Math.ceil(snap.countdownLeft)) : '开始';
    }else{
      count.hidden = true;
    }
  }
  const netText = $('net-text');
  if(netText) netText.textContent = snap.netNote || '';
  renderRanks(snap);
  const result = $('result');
  if(snap.phase === PHASE.finished && snap.result){
    if(result) result.hidden = false;
    document.body.classList.add('race-overlay-open');
    const title = $('result-title');
    const body = $('result-body');
    if(title) title.textContent = '第 ' + snap.result.place + ' 名完赛';
    if(body){
      const sec = Math.max(0, snap.result.time);
      body.textContent = '你在 ' + sec.toFixed(1) + ' 秒后到达终点，本场共 ' + snap.result.total + ' 辆车。NPC 会单独标明，不会算成联机玩家。可以再赛一次。';
    }
    $('controls').hidden = true;
  }
}

function applyServer(data){
  if(!data || !data.ok) return;
  usingServer = true;
  const prev = game.state.player;
  game.applyRemote(data);
  if(prev && game.state.player && game.state.player.id === prev.id && prev._keepMotion){
    game.state.player.x = prev.x; game.state.player.y = prev.y; game.state.player.z = prev.z;
    game.state.player.yaw = prev.yaw; game.state.player.speed = prev.speed;
    game.state.player.s = prev.s; game.state.player.finished = prev.finished;
    game.state.player.finishTime = prev.finishTime;
    game.state.player.steer = prev.steer;
  }
  game.state.player._keepMotion = true;
  if(typeof data.serverTime === 'number' && typeof data.goAt === 'number'){
    const skew = data.serverTime - (performance.now() / 1000);
    game.state.goAt = data.goAt - skew + (performance.now() / 1000);
  }
  if(data.phase === 'countdown' && game.state.phase === PHASE.intro){
    game.state.phase = PHASE.countdown;
  }
  if(data.phase === 'racing' && game.state.phase !== PHASE.finished){
    game.state.phase = PHASE.racing;
    if(!game.state.startedAt) game.state.startedAt = performance.now() / 1000;
  }
  game.state.netNote = game.state.netNote || '';
}

function payload(){
  const p = game.state.player;
  if(!p) return {};
  return {
    x:p.x, y:p.y, z:p.z, yaw:p.yaw, speed:p.speed, s:p.s,
    finished: !!p.finished, finishTime: p.finishTime, lateral: p.lateral
  };
}

function loop(now){
  raf = requestAnimationFrame(loop);
  const t = now / 1000;
  const dt = last ? Math.min(0.05, t - last) : 0.016;
  last = t;
  const snap = game.tick(dt, input ? input.read() : {});
  view?.update(snap, dt);
  view?.render();
  renderHud(snap);
}

async function loadTextures(THREE){
  const loader = new THREE.TextureLoader();
  const load = path => new Promise(resolve => {
    loader.load(path, tex => resolve(tex), undefined, () => resolve(null));
  });
  const asphalt = await load('assets/season3/escape-earth/asphalt-diff.jpg');
  const asphaltNorm = await load('assets/season3/escape-earth/asphalt-nor.jpg');
  const asphaltRough = await load('assets/season3/escape-earth/asphalt-rough.jpg');
  return {asphalt, asphaltNorm, asphaltRough, track: game.track};
}

async function startScene(){
  const THREE = await import('./lib/three.module.js');
  const textures = await loadTextures(THREE);
  view = createRaceView(THREE, canvas, textures);
  input = createRaceInput(document);
  size();
  const ready = game.snapshot();
  view.update(ready, 0.016);
  view.render();
}

function openPlayUi(){
  $('intro').hidden = true;
  $('result').hidden = true;
  document.body.classList.remove('race-overlay-open');
  $('controls').hidden = false;
}

async function beginPlay(){
  openPlayUi();
  game.beginLocalRace();
  usingServer = false;
  game.state.netNote = '正在尝试自动加入公共比赛。若服务还没启用，先用 9 辆 NPC 单机补位。';
  if(!net){
    net = createRaceNet({
      onSync(data){
        applyServer(data);
      },
      onStatus(info){
        if(info.ok){
          usingServer = true;
          game.state.online = true;
          game.state.netNote = info.note || game.state.netNote;
        }else if(info.offline || info.error){
          if(!usingServer){
            game.state.online = false;
            game.state.serverAuthNpcs = false;
            game.state.netNote = '当前还连不上本关联机服务，已用 9 辆 NPC 单机补位。它们不是在线玩家。服务启用后刷新即可自动加入。';
          }else if(info.needJoin){
            net.join({}).then(data => { if(data && data.ok) applyServer(data); });
          }
        }
        if(info.full){
          game.state.netNote = info.error || '比赛已满，请稍后再试。先用本地 NPC 练习。';
        }
      }
    });
  }
  const joined = await net.join({}).catch(() => null);
  if(joined && joined.ok && Number(joined.trackLength) === Number(game.track.length)){
    applyServer(joined);
    if(joined.phase === 'countdown' || joined.phase === 'racing'){
      game.state.phase = joined.phase;
    }else{
      game.startCountdown();
    }
    net.start(payload);
  }else if(joined && joined.ok){
    usingServer = false;
    game.state.online = false;
    game.state.serverAuthNpcs = false;
    if(game.state.phase !== PHASE.countdown && game.state.phase !== PHASE.racing){
      game.beginLocalRace();
    }
    game.state.netNote = '联机服务还是旧赛道（'+String(joined.trackLength||'未知')+' 米），与本关 200000 米不一致。已改用本地 9 辆 NPC 单机补位。它们不是在线玩家。启用新赛道需要重启 8080。';
    try{ net.leave(); }catch(e){}
  }else{
    game.state.serverAuthNpcs = false;
    if(game.state.phase !== PHASE.countdown && game.state.phase !== PHASE.racing){
      game.beginLocalRace();
    }
    game.state.netNote = '当前还连不上本关联机服务，已用 9 辆 NPC 单机补位。它们不是在线玩家。';
  }
  if(!raf) loop(performance.now());
}

async function restartPlay(){
  $('result').hidden = true;
  openPlayUi();
  if(usingServer && net){
    const data = await net.restart().catch(() => null);
    if(data && data.ok){
      const me = game.state.player;
      if(me) me._keepMotion = false;
      applyServer(data);
      if(game.state.player){
        const pose = data.you;
        if(pose){
          game.state.player.x = pose.x; game.state.player.y = pose.y; game.state.player.z = pose.z;
          game.state.player.yaw = pose.yaw; game.state.player.s = pose.s;
          game.state.player.speed = 0; game.state.player.finished = false; game.state.player.finishTime = null;
          game.state.player._keepMotion = true;
        }
      }
      if(data.phase === 'countdown') game.state.phase = PHASE.countdown;
      return;
    }
  }
  game.restartLocal();
}

$('start').addEventListener('click', () => { beginPlay().catch(showRenderError); });
$('again').addEventListener('click', () => { restartPlay().catch(showRenderError); });
window.addEventListener('resize', size);
if(window.visualViewport) window.visualViewport.addEventListener('resize', size);
window.addEventListener('pagehide', () => {
  if(raf) cancelAnimationFrame(raf);
  raf = 0;
  input?.dispose();
  view?.dispose();
  net?.leave();
});

stamp();
startScene().catch(showRenderError);
