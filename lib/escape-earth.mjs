export const ESCAPE_BUILD_ID='escape-20261120b';

export const PHASE={
  intro:'intro',
  city:'city',
  night:'night',
  track:'track',
  train:'train',
  invite:'invite',
  board:'board',
  voyage:'voyage',
  moon:'moon',
  refuse:'refuse',
  quake:'quake',
  lava:'lava',
  dead:'dead'
};

export const AREA={
  none:'none',
  earth:'earth',
  voyage:'voyage',
  moon:'moon'
};

export const TIMING=Object.freeze({
  night:4,
  track:4,
  train:3.2,
  board:2.2,
  voyage:8,
  refuseWait:10,
  quake:2.2,
  lava:3.2
});

export const LINE='时间不早了，快上车吧！';
export const BROADCAST_LINE='车载广播：时间不早了，快上车吧！';
export const LOOK_PITCH_LIMIT=Math.PI/2-0.02;
export function clampLookPitch(pitch){
  const n=Number(pitch);
  if(n===Infinity)return LOOK_PITCH_LIMIT;
  if(n===-Infinity)return -LOOK_PITCH_LIMIT;
  if(!Number.isFinite(n))return 0;
  return Math.max(-LOOK_PITCH_LIMIT,Math.min(LOOK_PITCH_LIMIT,n));
}
export const HUG_CAPTION='一对曾经分手的恋人紧紧抱住';
export const CROWD_COUNT=50;
export const CROWD_POSES=Object.freeze({point:16,gasp:16,photo:14,hug:4});
export const EARTH_SKY=Object.freeze({x:-40,y:48,z:-80});
export const OVERLOOK=Object.freeze({x:-10,z:-28,radius:11});
export const SKY_TIMING=Object.freeze({watch:4.5,lava:3.6,explode:1.8,dwell:1.2});
export const SKY_EVENT=Object.freeze({idle:'idle',watch:'watch',lava:'lava',explode:'explode',done:'done'});
export const START_COINS=200;

export const SHOP=Object.freeze([
  {id:'badge',name:'月球纪念徽章',price:20},
  {id:'tea',name:'热茶',price:12},
  {id:'scarf',name:'步行街围巾',price:28},
  {id:'lamp',name:'月球路灯',price:35},
  {id:'model',name:'悬浮车模型',price:60}
]);

export const STALLS=Object.freeze([
  {id:'noodles',name:'热汤面',price:18,stock:6,kind:'noodles',label:'面'},
  {id:'skewer',name:'烤串',price:10,stock:8,kind:'skewer',label:'串'},
  {id:'baozi',name:'包子',price:8,stock:8,kind:'baozi',label:'包'},
  {id:'soda',name:'汽水',price:6,stock:10,kind:'soda',label:'饮'},
  {id:'sweet',name:'甜品',price:12,stock:6,kind:'sweet',label:'甜'},
  {id:'dumpling',name:'煎饺',price:11,stock:6,kind:'dumpling',label:'饺'},
  {id:'pancake',name:'煎饼',price:9,stock:7,kind:'pancake',label:'饼'},
  {id:'soymilk',name:'豆浆',price:7,stock:8,kind:'soymilk',label:'浆'}
]);

export const WALK_LIMIT={earth:18,moon:36};
export const NET_POSE_LIMIT=40;
export const MOON_SPAWN={x:0,y:0,z:-14};

// Cinematic voyage layout (not a real lunar radius).
export const VOYAGE_LAYOUT=Object.freeze({
  cam:{x:0,y:1.55,z:0.6},
  look:{x:0,y:1.5,z:-12},
  moonStart:{x:0,y:2.2,z:-90,radius:8},
  moonEnd:{x:0,y:1.8,z:-14,radius:11},
  earthStart:{x:-7,y:-0.4,z:-18,radius:3.4},
  earthEnd:{x:-18,y:-5,z:-55,radius:1.15}
});

export const HINT={
  intro:'入夜后，一条通向月亮的轨道会伸到你面前。列车停稳后车门打开，车载广播会请你上车。点「好」就会前往月球城市和小吃街；点「不同意」则等车门关上、列车驶离后，地震和岩浆会到来。进入关卡会自动加入同一公共场景，不用建房间。游戏币只在这一关里使用，不能兑换真实货币。',
  city:'在出发的城市里走动，天色正在变暗。',
  night:'夜晚正在落下，请看向月亮那一侧。',
  track:'轨道正从通向月亮的那一端伸展到你面前。',
  train:'列车正在驶来并停到你面前。',
  invite:'车门已经打开。车载广播：时间不早了，快上车吧！',
  board:'你登上了列车。',
  voyage:'列车正在开往月球。',
  moon:'欢迎来到月球小吃街。南侧观景广场有人群朝着地球的方向看。走近那里就能看见天空中的地球。摊主和路人不是联机玩家。悬浮车走车道，不会穿过步行街。',
  refuse:'你拒绝了上车。请等待车门关上、列车驶离。',
  quake:'地球开始震动。',
  lava:'岩浆海浪正在扑来。',
  dead:'你没能离开地球。可以再试一次。',
  skyWatch:'很多人正朝着地球的方向看去。',
  skyLava:'地球表面正在被大量岩浆覆盖。',
  skyExplode:'地球突然爆炸了。这不会伤害在月球上的你。',
  skyDone:'爆炸已过，还能看见残余星尘。小吃街可以继续逛、继续买东西。',
  netConnecting:'正在加入公共场景…',
  netOnline:'已联机，同一公共场景。只显示和你在同一区域的玩家。',
  netReconnect:'联机断开，正在重连。单机剧情可以继续。',
  netSolo:'目前是单机。剧情不受影响。离线或服务未启动时不会出现假的在线人数。'
};

const EARTH_WALK=new Set([PHASE.city,PHASE.night,PHASE.track,PHASE.train,PHASE.invite,PHASE.refuse]);
const MOON_WALK=new Set([PHASE.moon]);

export function phaseArea(phase){
  if(phase===PHASE.voyage)return AREA.voyage;
  if(phase===PHASE.moon)return AREA.moon;
  if(phase===PHASE.intro||phase===PHASE.dead)return AREA.none;
  if(EARTH_WALK.has(phase)||phase===PHASE.board||phase===PHASE.quake||phase===PHASE.lava)return AREA.earth;
  return AREA.none;
}

export function canWalk(phase){
  return EARTH_WALK.has(phase)||MOON_WALK.has(phase);
}

export function catalog(){
  return SHOP.concat(STALLS);
}

export function shopById(id){
  return catalog().find(item=>item.id===id)||null;
}

export function totalShopCost(){
  return SHOP.reduce((sum,item)=>sum+item.price,0);
}

export function totalStallCost(){
  return STALLS.reduce((sum,item)=>sum+item.price,0);
}

export function angularDiameterDeg(radius,distance){
  return 2*Math.atan(radius/Math.max(1e-6,distance))*180/Math.PI;
}

export function lerpNum(a,b,u){return a+(b-a)*u;}

export function voyageBody(progress,which='moon'){
  const u=Math.max(0,Math.min(1,Number(progress)||0));
  const a=which==='earth'?VOYAGE_LAYOUT.earthStart:VOYAGE_LAYOUT.moonStart;
  const b=which==='earth'?VOYAGE_LAYOUT.earthEnd:VOYAGE_LAYOUT.moonEnd;
  const x=lerpNum(a.x,b.x,u), y=lerpNum(a.y,b.y,u), z=lerpNum(a.z,b.z,u);
  const radius=lerpNum(a.radius,b.radius,u);
  const cam=VOYAGE_LAYOUT.cam;
  const distance=Math.hypot(x-cam.x,y-cam.y,z-cam.z);
  return {x,y,z,radius,distance,angularDeg:angularDiameterDeg(radius,distance),u};
}


export const STREET=Object.freeze({
  laneMinX:-1.85,laneMaxX:1.85,laneMinZ:-22,laneMaxZ:30,
  carLaneX:14.5,carLaneMinX:11.5,carLaneMaxX:17.5,
  groundSize:560
});

export const STREET_LAYOUT=Object.freeze(STALLS.map((item,i)=>({
  id:item.id,
  index:i,
  x:i%2===0?-5.2:5.2,
  z:-18+Math.floor(i/2)*8
})));

export function stallBox(entry){
  const p=typeof entry==="number"?STREET_LAYOUT[entry]:entry;
  if(!p)return {id:"",minX:0,maxX:0,minZ:0,maxZ:0,x:0,z:0};
  return {id:p.id,minX:p.x-1.35,maxX:p.x+1.35,minZ:p.z-1.5,maxZ:p.z+1.5,x:p.x,z:p.z};
}

export function moonBlocked(x,z){
  for(const p of STREET_LAYOUT){
    const b=stallBox(p);
    if(x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ)return true;
  }
  return false;
}

export function earthFacingYaw(x,z){
  return Math.atan2(EARTH_SKY.x-x,EARTH_SKY.z-z);
}

export function nearOverlook(pose){
  const px=pose?.x||0, pz=pose?.z||0;
  return Math.hypot(px-OVERLOOK.x,pz-OVERLOOK.z)<=OVERLOOK.radius;
}

export function facingEarthAmount(pose,look){
  const yaw=look?.yaw||0;
  const fx=Math.sin(yaw), fz=Math.cos(yaw);
  const dx=EARTH_SKY.x-(pose?.x||0), dz=EARTH_SKY.z-(pose?.z||0);
  const len=Math.hypot(dx,dz)||1;
  return (fx*dx+fz*dz)/len;
}

export function stepSkyEvent(s,dt,now){
  if(!s||s.phase!==PHASE.moon)return s;
  let next={...s};
  const clock=now!=null?now:((next._skyClock||0)+dt);
  next._skyClock=clock;
  if(next.caption){
    const ct=next.captionAt!=null?clock-next.captionAt:(next.captionT||0)+dt;
    if(ct>=6){next.caption="";next.captionT=0;next.captionAt=0;}
    else next.captionT=ct;
  }
  const ev=next.skyEvent||SKY_EVENT.idle;
  if(ev===SKY_EVENT.idle){
    if(nearOverlook(next.pose)){
      if(!next.overlookSince)next.overlookSince=clock;
      next.overlookDwell=clock-next.overlookSince;
      const see=facingEarthAmount(next.pose,next.look)>0.18||next.overlookDwell>=SKY_TIMING.dwell;
      if(see){
        next={...next,skyEvent:SKY_EVENT.watch,skyEventT:0,skyEventAt:clock,hint:HINT.skyWatch,caption:HUG_CAPTION,captionT:0,captionAt:clock,lastAction:"sky-watch"};
      }
    }else{
      next.overlookDwell=0;
      next.overlookSince=0;
    }
    return next;
  }
  if(ev===SKY_EVENT.done)return next;
  const need=ev===SKY_EVENT.watch?SKY_TIMING.watch:ev===SKY_EVENT.lava?SKY_TIMING.lava:SKY_TIMING.explode;
  const started=next.skyEventAt!=null?next.skyEventAt:(clock-(next.skyEventT||0));
  const elapsed=clock-started;
  if(elapsed+1e-8>=need){
    const jump={skyEventT:0,skyEventAt:clock};
    if(ev===SKY_EVENT.watch)return {...next,...jump,skyEvent:SKY_EVENT.lava,hint:HINT.skyLava,lastAction:"sky-lava"};
    if(ev===SKY_EVENT.lava)return {...next,...jump,skyEvent:SKY_EVENT.explode,hint:HINT.skyExplode,lastAction:"sky-explode"};
    return {...next,...jump,skyEvent:SKY_EVENT.done,hint:HINT.skyDone,lastAction:"sky-done"};
  }
  return {...next,skyEventT:elapsed};
}

export function poseCountsOk(counts){
  const c=counts||CROWD_POSES;
  return (c.point||0)+(c.gasp||0)+(c.photo||0)+(c.hug||0)===CROWD_COUNT && c.hug===4;
}

function emptyState(){
  return {
    status:'intro',
    phase:PHASE.intro,
    phaseT:0,
    choice:null,
    locked:false,
    line:LINE,
    coins:START_COINS,
    bag:[],
    sold:{},
    skyEvent:SKY_EVENT.idle,
    skyEventT:0,
    skyEventAt:0,
    overlookDwell:0,
    overlookSince:0,
    caption:'',
    captionT:0,
    captionAt:0,
    pose:{x:0,y:0,z:6,yaw:0},
    look:{yaw:0,pitch:-0.12},
    trackProgress:0,
    trainProgress:0,
    voyageProgress:0,
    refuseProgress:0,
    studentGone:false,
    finished:false,
    hint:HINT.intro,
    lastAction:null
  };
}

export function createEscapeGame({now=()=>Date.now()/1000}={}){
  let s=emptyState();
  let entered=0;
  let lastT=null;

  function stamp(){
    return now();
  }

  function enter(phase,action,hint){
    s={...s,phase,phaseT:0,hint:hint||HINT[phase]||s.hint,lastAction:action||('enter-'+phase)};
    if(phase===PHASE.dead){s={...s,status:'dead',finished:true};}
    if(phase===PHASE.moon){s={...s,status:'playing',pose:{x:MOON_SPAWN.x,y:MOON_SPAWN.y,z:MOON_SPAWN.z,yaw:0}};}
    entered=stamp();
    return snapshot();
  }

  function snapshot(){
    return {
      ...s,
      build:ESCAPE_BUILD_ID,
      area:phaseArea(s.phase),
      canWalk:canWalk(s.phase),
      canChoose:s.phase===PHASE.invite&&!s.locked,
      shop:SHOP.map(item=>({...item,left:null})),
      stalls:STALLS.map(item=>({...item,left:Math.max(0,item.stock-(s.sold[item.id]||0))})),
      bag:s.bag.slice(),
      sold:{...s.sold},
      skyEvent:s.skyEvent,
      skyEventT:s.skyEventT,
      caption:s.caption||'',
      walkLimit:s.phase===PHASE.moon?WALK_LIMIT.moon:WALK_LIMIT.earth,
      pose:{...s.pose},
      look:{...s.look}
    };
  }

  function start(){
    if(s.status==='playing'&&s.phase!==PHASE.intro)return {ok:true,already:true,state:snapshot()};
    s={...emptyState(),status:'playing',phase:PHASE.city,hint:HINT.city,lastAction:'start'};
    entered=stamp();
    lastT=entered;
    return {ok:true,state:snapshot(),action:'start'};
  }

  function restart(){
    s=emptyState();
    lastT=null;
    return start();
  }

  function accept(){
    if(s.phase!==PHASE.invite)return {ok:false,reason:s.locked?'choice-locked':'not-invite',state:snapshot()};
    if(s.locked)return {ok:false,reason:'choice-locked',state:snapshot()};
    s={...s,choice:'yes',locked:true,hint:HINT.board,lastAction:'accept'};
    return {ok:true,action:'accept',...enter(PHASE.board,'accept',HINT.board),state:snapshot()};
  }

  function refuse(){
    if(s.phase!==PHASE.invite)return {ok:false,reason:s.locked?'choice-locked':'not-invite',state:snapshot()};
    if(s.locked)return {ok:false,reason:'choice-locked',state:snapshot()};
    s={...s,choice:'no',locked:true,studentGone:false,refuseProgress:0,hint:HINT.refuse,lastAction:'refuse'};
    return {ok:true,action:'refuse',...enter(PHASE.refuse,'refuse',HINT.refuse),state:snapshot()};
  }

  function buy(id){
    if(s.phase!==PHASE.moon)return {ok:false,reason:'not-moon',state:snapshot()};
    const item=shopById(id);
    if(!item)return {ok:false,reason:'no-item',state:snapshot()};
    const used=s.sold[item.id]||0;
    if(item.stock!=null&&used>=item.stock)return {ok:false,reason:'no-stock',state:snapshot()};
    if(s.coins<item.price)return {ok:false,reason:'no-coins',state:snapshot()};
    const sold={...s.sold,[item.id]:used+1};
    s={...s,coins:s.coins-item.price,sold,bag:s.bag.concat([{id:item.id,name:item.name,price:item.price}]),hint:`你买下了${item.name}。剩余游戏币 ${s.coins-item.price}。游戏币只在这一关里使用。`,lastAction:'buy-'+item.id};
    return {ok:true,action:'buy',item,left:item.stock!=null?item.stock-sold[item.id]:null,state:snapshot()};
  }

  function setLook(yaw,pitch){
    const p=clampLookPitch(pitch);
    const y=Number.isFinite(Number(yaw))?Number(yaw):0;
    s={...s,look:{yaw:y,pitch:p}};
    return snapshot();
  }

  function move(dx,dz,dt){
    if(!canWalk(s.phase))return snapshot();
    const speed=s.phase===PHASE.moon?4.6:3.8;
    const yaw=s.look.yaw;
    const fwd=-(Number(dz)||0);
    const strafe=Number(dx)||0;
    let x=s.pose.x+(Math.sin(yaw)*fwd+Math.cos(yaw)*strafe)*speed*dt;
    let z=s.pose.z+(Math.cos(yaw)*fwd-Math.sin(yaw)*strafe)*speed*dt;
    const limit=s.phase===PHASE.moon?WALK_LIMIT.moon:WALK_LIMIT.earth;
    x=Math.max(-limit,Math.min(limit,x));
    z=Math.max(-limit,Math.min(limit,z));
    if(s.phase===PHASE.moon&&moonBlocked(x,z)){
      const ox=Math.max(-limit,Math.min(limit,s.pose.x));
      const oz=Math.max(-limit,Math.min(limit,s.pose.z));
      if(!moonBlocked(x,oz))z=oz;
      else if(!moonBlocked(ox,z))x=ox;
      else {x=ox;z=oz;}
    }
    s={...s,pose:{...s.pose,x,y:0,z,yaw}};
    return snapshot();
  }

  function advanceFrom(phase){
    if(phase===PHASE.city)return enter(PHASE.night,'night',HINT.night);
    if(phase===PHASE.night)return enter(PHASE.track,'track',HINT.track);
    if(phase===PHASE.track){
      s={...s,trackProgress:1};
      return enter(PHASE.train,'train',HINT.train);
    }
    if(phase===PHASE.train){
      s={...s,trainProgress:1};
      return enter(PHASE.invite,'invite',HINT.invite);
    }
    if(phase===PHASE.board)return enter(PHASE.voyage,'voyage',HINT.voyage);
    if(phase===PHASE.voyage){
      s={...s,voyageProgress:1};
      return enter(PHASE.moon,'arrive',HINT.moon);
    }
    if(phase===PHASE.refuse){
      s={...s,refuseProgress:1,studentGone:true};
      return enter(PHASE.quake,'quake',HINT.quake);
    }
    if(phase===PHASE.quake)return enter(PHASE.lava,'lava',HINT.lava);
    if(phase===PHASE.lava)return enter(PHASE.dead,'dead',HINT.dead);
    return snapshot();
  }

  function tick(){
    if(s.status!=='playing'&&s.phase!==PHASE.dead)return snapshot();
    const t=stamp();
    if(lastT==null)lastT=t;
    const dt=Math.max(0,Math.min(0.25,t-lastT));
    lastT=t;
    s={...s,phaseT:Math.max(0,t-entered)};
    const p=s.phase;
    if(p===PHASE.night)s={...s,phaseT:s.phaseT};
    if(p===PHASE.track)s={...s,trackProgress:Math.min(1,s.phaseT/TIMING.track)};
    if(p===PHASE.train)s={...s,trainProgress:Math.min(1,s.phaseT/TIMING.train)};
    if(p===PHASE.voyage)s={...s,voyageProgress:Math.min(1,s.phaseT/TIMING.voyage)};
    if(p===PHASE.refuse){
      const u=Math.min(1,s.phaseT/TIMING.refuseWait);
      s={...s,refuseProgress:u,studentGone:s.phaseT>=TIMING.refuseWait};
    }
    const due={
      [PHASE.city]:TIMING.night*0, // city short settle then night: use 1.6s
      [PHASE.night]:TIMING.night,
      [PHASE.track]:TIMING.track,
      [PHASE.train]:TIMING.train,
      [PHASE.board]:TIMING.board,
      [PHASE.voyage]:TIMING.voyage,
      [PHASE.refuse]:TIMING.refuseWait,
      [PHASE.quake]:TIMING.quake,
      [PHASE.lava]:TIMING.lava
    };
    const reached=(need)=>s.phaseT+1e-8>=need;
    if(p===PHASE.city&&reached(1.6))advanceFrom(p);
    else if(due[p]!=null&&p!==PHASE.city&&reached(due[p]))advanceFrom(p);
    if(s.phase===PHASE.moon)s=stepSkyEvent(s,dt,t);
    return snapshot();
  }

  return {start,restart,accept,refuse,buy,move,setLook,tick,snapshot,now:stamp};
}
