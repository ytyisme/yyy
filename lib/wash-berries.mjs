export const GOOD_COUNT=30;
export const BAD_COUNT=0;
export const TOTAL_BERRIES=GOOD_COUNT;
export const LONG_PRESS_MS=220;
export const PRESS_CANCEL_PX=14;
export const WASH_COMPLETE=1;
export const WATER_RIM=1;
export const WATER_FILL_RATE=0.22;
export const WASH_RATE=0.85;
export const BERRY_RADIUS=0.095;
export const BRUSH_TIP_LOCAL_Y=-0.14;
export const BRUSH_HOLD_ORIGIN_Y=0.36;
export const BERRY_HOLD_ORIGIN_Y=0.7;
export const BRUSH_CONTACT_PADDING=0.2;

function berry(id,kind){
  return {
    id,
    kind,
    dirty:true,
    washed:false,
    wet:false,
    washProgress:0,
    location:'dirty-basin'
  };
}

function makeBerries(){
  const list=[];
  for(let i=0;i<TOTAL_BERRIES;i++)list.push(berry('good-'+i,'good'));
  return list;
}

export function packBerryPositions(count=TOTAL_BERRIES,layout=DEFAULT_LAYOUT,berryR=BERRY_RADIUS){
  const basin=layout.dirty;
  const positions=[];
  for(let layerY=0;positions.length<count;layerY++){
    const y=basin.y+0.11+layerY*(berryR*1.55);
    if(y>basin.y+basin.height-0.05)break;
    for(let ring=0;ring<7&&positions.length<count;ring++){
      const n=ring===0?1:ring*6;
      const rad=ring*berryR*1.92;
      if(rad>basin.radius-0.16)break;
      for(let i=0;i<n&&positions.length<count;i++){
        const a=i/Math.max(1,n)*Math.PI*2+layerY*0.27;
        positions.push({
          x:basin.x+Math.cos(a)*rad,
          y,
          z:basin.z+Math.sin(a)*rad
        });
      }
    }
  }
  while(positions.length<count){
    const last=positions[positions.length-1]||{x:basin.x,y:0.2,z:basin.z};
    positions.push({x:last.x,y:last.y+0.12,z:last.z});
  }
  return positions;
}

export function brushTipFromOrigin(origin,rotationZ=0,tipLocalY=BRUSH_TIP_LOCAL_Y,rotationX=0){
  let x=0,y=tipLocalY,z=0;
  const cx=Math.cos(rotationX),sx=Math.sin(rotationX);
  const y1=y*cx-z*sx;
  const z1=y*sx+z*cx;
  y=y1;z=z1;
  const cz=Math.cos(rotationZ),sz=Math.sin(rotationZ);
  const x2=x*cz-y*sz;
  const y2=x*sz+y*cz;
  return {x:origin.x+x2,y:origin.y+y2,z:origin.z+z};
}

export function brushTouchesBerry(tip,berry,padding=BRUSH_CONTACT_PADDING,berryR=BERRY_RADIUS){
  const dx=tip.x-berry.x,dy=tip.y-berry.y,dz=tip.z-berry.z;
  const reach=berryR+padding;
  return dx*dx+dy*dy+dz*dz<=reach*reach;
}

export function countsOf(berries){
  const counts={
    total:berries.length,
    good:0,
    bad:0,
    washedGood:0,
    washedInClean:0,
    unwashedGoodInClean:0,
    badInClean:0,
    badInTrash:0,
    goodInTrash:0,
    inDirtyBasin:0,
    loose:0,
    held:0
  };
  const seenClean=new Set();
  for(const item of berries){
    if(item.kind==='good')counts.good++;
    else counts.bad++;
    if(item.kind==='good'&&item.washed)counts.washedGood++;
    if(item.location==='dirty-basin')counts.inDirtyBasin++;
    if(item.location==='loose')counts.loose++;
    if(item.location==='held')counts.held++;
    if(item.location==='clean-basin'){
      if(item.kind==='good'&&item.washed){
        if(!seenClean.has(item.id)){
          seenClean.add(item.id);
          counts.washedInClean++;
        }
      }else if(item.kind==='good')counts.unwashedGoodInClean++;
      else counts.badInClean++;
    }
    if(item.location==='trash'){
      if(item.kind==='bad')counts.badInTrash++;
      else counts.goodInTrash++;
    }
  }
  counts.won=counts.washedInClean===TOTAL_BERRIES&&counts.bad===0;
  return counts;
}

export function isWon(berries){
  return countsOf(berries).won;
}

export function createWashGame(){
  let berries=makeBerries();
  let faucetOn=false;
  let waterLevel=0;
  let overflowing=false;
  let held=null;
  let hint='';
  let finished=false;

  function snapshot(){
    return {
      berries:berries.map(item=>({...item})),
      faucetOn,
      waterLevel,
      overflowing,
      held:held?{...held}:null,
      hint,
      finished,
      counts:countsOf(berries)
    };
  }

  function reset(){
    berries=makeBerries();
    faucetOn=false;
    waterLevel=0;
    overflowing=false;
    held=null;
    hint='先打开右上角水龙头，让水从画面顶端流进左边的盆、浸湿草莓。然后长按刷子拿起，把刷毛贴着湿草莓来回刷；刷干净后长按草莓放进右边净盆。松开刷子或草莓就会掉下来。';
    finished=false;
    return snapshot();
  }

  function setFaucet(on){
    faucetOn=!!on;
    if(!faucetOn)overflowing=false;
    return snapshot();
  }

  function toggleFaucet(){
    return setFaucet(!faucetOn);
  }

  function tickWater(dt){
    const seconds=Math.max(0,Number(dt)||0);
    if(faucetOn){
      waterLevel=Math.min(WATER_RIM,waterLevel+WATER_FILL_RATE*seconds);
      overflowing=waterLevel>=WATER_RIM;
    }else{
      overflowing=false;
    }
    return snapshot();
  }

  function findBerry(id){
    return berries.find(item=>item.id===id);
  }

  function markWet(id,{inWater=false,underStream=false}={}){
    const item=findBerry(id);
    if(!item)return snapshot();
    if(inWater||underStream)item.wet=true;
    return snapshot();
  }

  function scrubBerry(id,amount,{inWater=false,underStream=false,contact=false}={}){
    const item=findBerry(id);
    if(!item||!contact)return {ok:false,reason:'no-contact',state:snapshot()};
    const watered=item.wet||inWater||underStream;
    if(!watered){
      hint='先打开水龙头，让水冲到或浸湿这颗草莓，再用刷子刷。';
      return {ok:false,reason:'needs-water',state:snapshot()};
    }
    item.wet=true;
    item.washProgress=Math.min(WASH_COMPLETE,item.washProgress+Math.max(0,Number(amount)||0));
    if(item.washProgress<WASH_COMPLETE){
      hint=`正在刷洗这颗草莓：${Math.round(item.washProgress*100)}%`;
    }else{
      item.dirty=false;
      item.washed=true;
      item.dirty=false;
      hint='这颗草莓已经洗净，长按它放进右边的净盆。';
    }
    return {ok:true,washed:item.washed,kind:item.kind,state:snapshot()};
  }

  function holdBrush(){
    if(held)return {ok:false,reason:'already-holding',state:snapshot()};
    held={type:'brush'};
    hint='刷子已拿起。把刷毛贴着浸湿的草莓来回刷，脏污会慢慢减少；松开就会掉下来。';
    return {ok:true,state:snapshot()};
  }

  function holdBerry(id){
    const item=findBerry(id);
    if(!item)return {ok:false,reason:'missing',state:snapshot()};
    if(held)return {ok:false,reason:'already-holding',state:snapshot()};
    item.location='held';
    held={type:'berry',id};
    hint=item.washed?'草莓已洗净，放进右边净盆；松开就会掉落。':'这颗还没洗干净。先浸湿，再拿刷子贴着它刷。';
    return {ok:true,state:snapshot()};
  }

  function releaseHeld(){
    if(!held)return {ok:false,reason:'nothing-held',state:snapshot(),held:null};
    const previous=held;
    if(previous.type==='berry'){
      const item=findBerry(previous.id);
      if(item&&item.location==='held')item.location='loose';
    }
    held=null;
    return {ok:true,held:previous,state:snapshot()};
  }

  function placeBerry(id,target){
    const item=findBerry(id);
    if(!item)return {ok:false,reason:'missing',state:snapshot()};
    if(held&&held.type==='berry'&&held.id===id){
      return {ok:false,reason:'still-held',hint:'请先松开，让草莓掉下去。',state:snapshot()};
    }
    if(target==='clean-basin'){
      if(!item.washed){
        hint='这颗还没洗干净。先打开水龙头浸湿，再用刷子刷洗，然后才能放进净盆。';
        return {ok:false,reason:'unwashed-in-clean',hint,state:snapshot()};
      }
      const already=item.location==='clean-basin';
      item.location='clean-basin';
      const counts=countsOf(berries);
      hint=already?'这颗洗净的草莓已经在净盆里了。':`已放入净盆 ${counts.washedInClean}/${TOTAL_BERRIES} 颗。`;
      if(counts.won){
        finished=true;
        hint='通关了：30 颗草莓都洗净并放进了右边的净盆。';
      }
      return {ok:true,counted:!already,state:snapshot()};
    }
    if(target==='dirty-basin'||target==='loose'||target==='table'){
      item.location=target==='table'?'loose':target;
      return {ok:true,state:snapshot()};
    }
    return {ok:false,reason:'unknown-target',state:snapshot()};
  }

  reset();
  return {
    reset,
    snapshot,
    counts(){return countsOf(berries);},
    setFaucet,
    toggleFaucet,
    tickWater,
    markWet,
    scrubBerry,
    holdBrush,
    holdBerry,
    releaseHeld,
    placeBerry,
    isWon(){return countsOf(berries).won;}
  };
}

export function createPressTracker({longPressMs=LONG_PRESS_MS,cancelPx=PRESS_CANCEL_PX}={}){
  let press=null;

  function clear(){
    press=null;
  }

  function down(pointerId,x,y,target){
    press={
      pointerId,
      startX:x,
      startY:y,
      x,
      y,
      target,
      startAt:0,
      started:false,
      cancelled:false,
      picked:false
    };
    return press;
  }

  function markStart(time){
    if(!press||press.started)return press;
    press.started=true;
    press.startAt=time;
    return press;
  }

  function move(pointerId,x,y){
    if(!press||press.pointerId!==pointerId)return press;
    press.x=x;
    press.y=y;
    const dx=x-press.startX;
    const dy=y-press.startY;
    if(!press.picked&&dx*dx+dy*dy>cancelPx*cancelPx)press.cancelled=true;
    return press;
  }

  function canPick(time){
    if(!press||press.cancelled||press.picked||!press.started)return false;
    return time-press.startAt>=longPressMs;
  }

  function pick(){
    if(!press||press.cancelled)return null;
    press.picked=true;
    return press.target;
  }

  function up(pointerId){
    if(!press||press.pointerId!==pointerId)return {press:null,released:false};
    const result={press:{...press},released:press.picked,cancelled:press.cancelled,target:press.target};
    clear();
    return result;
  }

  function cancel(pointerId){
    if(!press||(pointerId!=null&&press.pointerId!==pointerId))return {press:null,released:false,cancelled:true};
    const result={press:{...press},released:press.picked,cancelled:true,target:press.target};
    clear();
    return result;
  }

  return {
    down,
    markStart,
    move,
    canPick,
    pick,
    up,
    cancel,
    clear,
    current(){return press?{...press}:null;}
  };
}

export function dropTargetFromPoint(x,z,y,layout){
  const {dirty,clean}=layout;
  function inOpening(bin){
    const dx=x-bin.x;
    const dz=z-bin.z;
    const top=bin.y+bin.height+bin.catch;
    const bottom=bin.y-0.05;
    return dx*dx+dz*dz<=bin.radius*bin.radius&&y<=top&&y>=bottom;
  }
  if(inOpening(dirty))return 'dirty-basin';
  if(inOpening(clean))return 'clean-basin';
  return 'loose';
}

export const DEFAULT_LAYOUT={
  dirty:{x:-1.15,y:0,z:0,radius:0.86,height:0.52,catch:0.22},
  clean:{x:1.15,y:0,z:0,radius:0.86,height:0.52,catch:0.22}
};

export function faucetButtonLabel(faucetOn){
  return faucetOn?'水龙头：开':'水龙头：关';
}

export function planFaucetClick({introOpen=false,faucetOn=false}={}){
  if(introOpen){
    return {
      startRound:true,
      faucetOn:true,
      label:faucetButtonLabel(true),
      pressed:true,
      message:null
    };
  }
  const next=!faucetOn;
  return {
    startRound:false,
    faucetOn:next,
    label:faucetButtonLabel(next),
    pressed:next,
    message:null
  };
}

// Backward-compatible name used by older tests/pages: intro clicks now open water
// and start the round instead of blocking the button.
export function handleFaucetClick(input={}){
  const plan=planFaucetClick(input);
  return {toggle:true,faucetOn:plan.faucetOn,startRound:plan.startRound,label:plan.label,pressed:plan.pressed,message:plan.message};
}

export function applyFaucetClick(session){
  const game=session.game;
  const introOpen=!!session.introOpen;
  const plan=planFaucetClick({introOpen,faucetOn:game.snapshot().faucetOn});
  const ticks=session.ticks||(session.ticks=[]);
  if(plan.startRound){
    game.reset();
    session.introOpen=false;
    session.running=true;
    session.started=(session.started||0)+1;
  }
  game.setFaucet(plan.faucetOn);
  const state=game.snapshot();
  session.label=plan.label;
  session.pressed=plan.pressed;
  session.faucetOn=state.faucetOn;
  if(session.view&&typeof session.view.tick==='function'){
    if(typeof session.view.resize==='function')session.view.resize();
    session.view.tick(0,state);
    ticks.push({
      faucetOn:state.faucetOn,
      waterLevel:state.waterLevel,
      overflowing:state.overflowing,
      introOpen:session.introOpen,
      running:!!session.running,
      label:plan.label,
      pressed:plan.pressed
    });
  }else{
    session.pendingTick=state;
    ticks.push({
      faucetOn:state.faucetOn,
      waterLevel:state.waterLevel,
      overflowing:state.overflowing,
      introOpen:session.introOpen,
      running:!!session.running,
      label:plan.label,
      pressed:plan.pressed,
      viewMissing:true
    });
  }
  return {plan,state,session};
}

export function flushPendingFaucetTick(session){
  if(!session.pendingTick||!session.view)return false;
  if(typeof session.view.resize==='function')session.view.resize();
  session.view.tick(0,session.pendingTick);
  session.ticks=session.ticks||[];
  session.ticks.push({
    faucetOn:session.pendingTick.faucetOn,
    flushed:true,
    introOpen:session.introOpen,
    running:!!session.running
  });
  session.pendingTick=null;
  return true;
}
