import {
  SNAKE_BUILD_ID, WORLD_RADIUS, BEAN_TARGET, BASE_SPEED, BOOST_SPEED, TURN_RATE,
  SEGMENT_GAP, BASE_SEGMENTS, HEAD_RADIUS, BEAN_RADIUS, VIEW_RADIUS, RESPAWN_WAIT, BOOST_DRAIN
} from './snake-const.mjs';
import {defaultSkin, validateSkin, loadSavedSkin} from './snake-skin.mjs';

export {SNAKE_BUILD_ID};

function wrap(angle){
  while(angle>Math.PI) angle -= Math.PI*2;
  while(angle<-Math.PI) angle += Math.PI*2;
  return angle;
}

function lengthFromScore(score){ return BASE_SEGMENTS + Math.floor(Math.max(0, score)*0.65); }

function spawnBody(x,y,heading,n){
  const body=[];
  const dx=Math.cos(heading), dy=Math.sin(heading);
  for(let i=0;i<n;i++) body.push({x:x-dx*SEGMENT_GAP*i, y:y-dy*SEGMENT_GAP*i});
  return body;
}

function makeNpc(i, t){
  const ang = i * 2.1;
  const x = Math.cos(ang)*280, y=Math.sin(ang)*280;
  return {
    id: 'npc-'+i, name: ['慢行','巡逻','觅食'][i%3], kind:'npc',
    x,y, heading: ang+Math.PI, want: ang+Math.PI, boost:false, alive:true, score: 4+i*3, best:4+i*3,
    body: spawnBody(x,y,ang+Math.PI, BASE_SEGMENTS+i*2),
    skin: defaultSkin(), deadAt:0
  };
}

export function createLocalArena(){
  const beans=[];
  let beanId=1;
  function spawnBean(v=1,x,y){
    if(x==null){
      const a=Math.random()*Math.PI*2, r=Math.sqrt(Math.random())*(WORLD_RADIUS-30);
      x=Math.cos(a)*r; y=Math.sin(a)*r;
    }
    const b={id:beanId++, x,y, v:v>1?3:1};
    beans.push(b);
    return b;
  }
  while(beans.length<BEAN_TARGET) spawnBean(Math.random()>0.08?1:3);
  return {beans, spawnBean};
}

export function createSnakeGame(){
  const arena = createLocalArena();
  const state = {
    online:false,
    netNote:'尚未连接到服务器。',
    you: null,
    peers: [],
    beans: arena.beans,
    ranking: [],
    localId: 'local',
    world: {radius:WORLD_RADIUS, beanTarget:BEAN_TARGET},
    offline:true,
    paused:false,
    pauseStarted:0,
    pauseHeld:0
  };

  function resetYou(skin){
    const heading = -Math.PI/2;
    state.you = {
      id:'local', name:'你', kind:'player', x:0, y:80, heading, want:heading, boost:false,
      alive:true, score:0, best:0, body:spawnBody(0,80,heading,BASE_SEGMENTS),
      skin: skin || loadSavedSkin(), deadAt:0, respawnIn:0
    };
    state.peers = [makeNpc(0), makeNpc(1), makeNpc(2)];
    state.offline = true;
    state.online = false;
    state.netNote = '当前离线，场地里的是电脑蛇，不是在线玩家。';
  }

  resetYou();

  function moveSnake(snake, dt){
    if(!snake.alive) return;
    let delta = wrap(snake.want - snake.heading);
    const maxTurn = TURN_RATE * dt;
    if(delta>maxTurn) delta=maxTurn;
    if(delta<-maxTurn) delta=-maxTurn;
    snake.heading = wrap(snake.heading + delta);
    const speed = (snake.boost && snake.score>6) ? BOOST_SPEED : BASE_SPEED;
    if(snake.boost && snake.score>6) snake.score = Math.max(0, snake.score - BOOST_DRAIN*dt);
    snake.x += Math.cos(snake.heading)*speed*dt;
    snake.y += Math.sin(snake.heading)*speed*dt;
    if(Math.hypot(snake.x,snake.y) > WORLD_RADIUS - HEAD_RADIUS){
      kill(snake, true);
      return;
    }
    snake.body.unshift({x:snake.x, y:snake.y});
    for(let i=1;i<snake.body.length;i++){
      const p=snake.body[i-1], c=snake.body[i];
      const d=Math.hypot(p.x-c.x,p.y-c.y);
      if(d>SEGMENT_GAP && d>1e-6){
        const k=(d-SEGMENT_GAP)/d;
        c.x += (p.x-c.x)*k;
        c.y += (p.y-c.y)*k;
      }
    }
    const target = Math.min(420, lengthFromScore(snake.score));
    if(snake.body.length>target) snake.body.length=target;
    else while(snake.body.length<target) snake.body.push({...snake.body[snake.body.length-1]});
  }

  function kill(snake, drop){
    if(!snake.alive) return;
    snake.alive=false;
    snake.deadAt = performance.now()/1000;
    snake.boost=false;
    if(drop){
      const step=Math.max(1, Math.floor(snake.body.length/28));
      snake.body.forEach((p,i)=>{ if(i%step===0) arena.spawnBean(1, p.x, p.y); });
    }
    snake.body=[];
    snake.score=0;
  }

  function eat(snake){
    if(!snake.alive) return;
    const reach=HEAD_RADIUS+BEAN_RADIUS;
    for(let i=arena.beans.length-1;i>=0;i--){
      const b=arena.beans[i];
      if(Math.hypot(snake.x-b.x,snake.y-b.y)<=reach){
        snake.score += b.v;
        snake.best = Math.max(snake.best, snake.score);
        arena.beans.splice(i,1);
      }
    }
    while(arena.beans.length<BEAN_TARGET) arena.spawnBean(Math.random()>0.08?1:3);
  }

  function collide(){
    const living = [state.you, ...state.peers].filter(s=>s && s.alive);
    for(const hunter of living){
      if(!hunter.alive) continue;
      for(const other of living){
        if(other===hunter || !other.alive) continue;
        for(let i=4;i<(other.body||[]).length;i++){
          const s=other.body[i];
          if(Math.hypot(hunter.x-s.x, hunter.y-s.y) <= HEAD_RADIUS+4){
            kill(hunter, true);
            break;
          }
        }
      }
    }
  }

  function thinkNpc(npc, t){
    if(!npc.alive){
      if(t - npc.deadAt >= RESPAWN_WAIT){
        const a=Math.random()*Math.PI*2, r=200+Math.random()*400;
        npc.x=Math.cos(a)*r; npc.y=Math.sin(a)*r; npc.heading=a+Math.PI; npc.want=npc.heading;
        npc.alive=true; npc.score=3; npc.body=spawnBody(npc.x,npc.y,npc.heading,BASE_SEGMENTS);
      }
      return;
    }
    npc.want = npc.heading + Math.sin(t*0.6 + npc.score)*0.4;
    let nearest=null, best=1e9;
    for(const b of arena.beans){
      const d=Math.hypot(npc.x-b.x,npc.y-b.y);
      if(d<best){best=d; nearest=b;}
    }
    if(nearest && best<260) npc.want = Math.atan2(nearest.y-npc.y, nearest.x-npc.x);
    npc.boost = false;
  }

  function rank(){
    const all=[state.you, ...state.peers].filter(Boolean);
    return all.sort((a,b)=>((a.alive?a.score:-1)-(b.alive?b.score:-1)) || (b.best-a.best))
      .map((s,i)=>({place:i+1, id:s.id, name:s.kind==='npc'?('电脑蛇 · '+s.name):s.name, score:s.alive?Math.floor(s.score):0, best:Math.floor(s.best), alive:s.alive, kind:s.kind}));
  }

  function visibleBeans(x,y){
    return arena.beans.filter(b => Math.hypot(b.x-x,b.y-y) <= VIEW_RADIUS);
  }

  return {
    state,
    resetYou,
    setSkin(skin){
      try{ if(state.you) state.you.skin = validateSkin(skin); }catch{}
    },
    setPaused(on){
      on = !!on;
      if(on === state.paused) return;
      const now = performance.now()/1000;
      if(on){
        state.paused = true;
        state.pauseStarted = now;
      }else{
        const held = now - (state.pauseStarted || now);
        state.pauseHeld += Math.max(0, held);
        if(state.you && state.you.deadAt) state.you.deadAt += held;
        for(const p of state.peers){ if(p && p.deadAt) p.deadAt += held; }
        state.paused = false;
        state.pauseStarted = 0;
      }
    },
    applyRemote(data){
      if(!data || !data.ok) return;
      const keepPaused = state.paused;
      state.online = true;
      state.offline = false;
      state.you = data.you;
      if(state.you) state.you.paused = !!(data.paused || (data.you && data.you.paused));
      state.paused = !!(data.paused || (data.you && data.you.paused));
      state.peers = data.peers || [];
      state.beans = data.beans || [];
      state.ranking = data.ranking || [];
      state.localId = data.playerId;
      state.world = data.world || state.world;
      state.netNote = data.onlineNote || ('已联机，场上 ' + data.online + ' 名真实玩家。');
      // if server ignored pause, do not pretend we are paused
      if(keepPaused && !state.paused && data.you && data.you.alive){
        state.netNote = '当前服务器还不支持联机暂停，不能只在画面上停下。其他玩家仍按正常规则移动。';
      }
    },
    markOffline(reason){
      const wasPaused = state.paused;
      if(state.online){
        resetYou(state.you && state.you.skin);
      }
      state.online=false;
      state.offline=true;
      state.paused=false;
      state.pauseStarted=0;
      state.netNote = reason || '当前离线，场地里的是电脑蛇，不是在线玩家。';
      if(wasPaused) this.setPaused(true);
    },
    tick(dt, input){
      if(state.paused && !state.online){
        return;
      }
      if(state.online){
        if(state.you && !state.paused){ state.you.want = input.heading; state.you.boost = input.boost; }
        return;
      }
      const t = performance.now()/1000;
      if(state.you && !state.you.alive){
        state.you.respawnIn = Math.max(0, RESPAWN_WAIT - (t - (state.you.deadAt||0)));
        if(state.you.respawnIn<=0){
          state.you.x=0; state.you.y=80; state.you.heading=-Math.PI/2; state.you.want=state.you.heading;
          state.you.alive=true; state.you.score=0; state.you.body=spawnBody(0,80,state.you.heading,BASE_SEGMENTS);
        }
      }else if(state.you){
        state.you.want = input.heading;
        state.you.boost = input.boost;
      }
      const all=[state.you, ...state.peers];
      for(const s of all) if(s && s.kind==='npc') thinkNpc(s,t);
      for(const s of all) if(s) moveSnake(s, dt);
      for(const s of all) if(s) eat(s);
      collide();
      if(state.you){
        state.beans = visibleBeans(state.you.x, state.you.y);
      }
      state.ranking = rank();
    },
    snapshot(){
      return {
        you: state.you,
        peers: state.peers,
        beans: state.online ? state.beans : (state.beans || []),
        ranking: state.ranking,
        localId: state.you && state.you.id,
        online: state.online,
        offline: state.offline,
        paused: state.paused,
        netNote: state.netNote,
        world: state.world
      };
    }
  };
}
