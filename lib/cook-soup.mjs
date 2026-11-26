export const COOK_BUILD_ID='soup-20261114a';
export const CUTS_NEEDED=5;
export const SALT_SCOOPS_NEEDED=3;
export const STIR_LAPS_NEEDED=5;
export const STIR_MIN_RADIUS=0.22;
export const STIR_JITTER_ANGLE=0.03;
export const HOLD_PLANE_Y=0.42;

export const PHASE={
  CUT_SCALLION:'cut-scallion',
  POT_SCALLION:'pot-scallion',
  CUT_CARROT:'cut-carrot',
  POT_FINISH:'pot-finish',
  TASTE:'taste',
  DONE:'done'
};

export const LAYOUT={
  table:{
    board:{x:0,y:0,z:0,width:1.6,depth:1.0,height:0.08},
    vegetable:{x:0,y:0.1,z:0,radius:0.42},
    knife:{x:0.62,y:0.1,z:0.22,radius:0.28}
  },
  pot:{
    pot:{x:0,y:0,z:0,radius:0.64,height:0.46,catch:0.2},
    pile:{x:1.18,y:0.1,z:0.12,radius:0.32},
    shovelHome:{x:1.18,y:0.14,z:0.82,radius:0.28},
    saltBox:{x:-1.18,y:0.1,z:0.16,radius:0.28,height:0.18},
    saltSpoonHome:{x:-1.18,y:0.18,z:0.58,radius:0.22}
  },
  holdY:HOLD_PLANE_Y
};

export function hintFor(phase,extra={}){
  if(phase===PHASE.CUT_SCALLION)return '砧板上有一整根大葱。点大葱或下方「切菜」，每切一刀算一次，切满 5 下会自动来到锅边。';
  if(phase===PHASE.POT_SCALLION)return '锅里是白色的汤，切好的葱在旁边。先点「拿起铲子」，再「铲起葱」，然后「倒进锅里」。铲子不会自己把葱加进去。';
  if(phase===PHASE.CUT_CARROT)return '回到厨房桌子，这次要切胡萝卜。和刚才一样，点胡萝卜或「切菜」，切满 5 下会自动回到锅边。';
  if(phase===PHASE.POT_FINISH){
    if(extra.readyToStir)return '大葱、胡萝卜和 3 勺盐都已经下锅。绕着锅心拖动搅拌，转满 5 整圈。来回晃不会算圈。';
    return '锅里还留着刚才的葱。把胡萝卜铲进锅，再从盐盒里舀盐倒进锅，一共 3 勺。顺序不限，但都下锅后才能搅拌。';
  }
  if(phase===PHASE.TASTE)return '汤已经搅拌好了。点下方「品尝这碗汤」，用勺子舀一口尝尝。';
  if(phase===PHASE.DONE)return '品尝完毕，这碗葱胡萝卜汤做好了。这一关没有额外奖励。';
  return '';
}

export function unwrapDelta(prev,next){
  let delta=next-prev;
  const tau=Math.PI*2;
  while(delta>Math.PI)delta-=tau;
  while(delta<-Math.PI)delta+=tau;
  return delta;
}

export function createStirTracker({
  cx=0,
  cz=0,
  minRadius=STIR_MIN_RADIUS,
  jitterAngle=STIR_JITTER_ANGLE
}={}){
  let last=null;
  let accumulated=0;
  function snapshot(){
    const tau=Math.PI*2;
    const abs=Math.abs(accumulated);
    const laps=Math.floor(abs/tau+1e-9);
    return {
      radians:accumulated,
      laps,
      progress:(abs/tau)-laps,
      direction:accumulated>0.0001?1:accumulated<-0.0001?-1:0
    };
  }
  return {
    sample(x,z){
      const dx=x-cx;
      const dz=z-cz;
      const radius=Math.hypot(dx,dz);
      if(radius<minRadius){
        if(last)last={angle:last.angle,valid:false};
        return snapshot();
      }
      const angle=Math.atan2(dz,dx);
      if(last&&last.valid){
        const delta=unwrapDelta(last.angle,angle);
        if(Math.abs(delta)>=jitterAngle)accumulated+=delta;
      }
      last={angle,valid:true};
      return snapshot();
    },
    endStroke(){
      if(last)last={angle:last.angle,valid:false};
      return snapshot();
    },
    snapshot,
    reset(){
      last=null;
      accumulated=0;
      return snapshot();
    }
  };
}

export function inOpening(x,z,y,bin){
  const dx=x-bin.x;
  const dz=z-bin.z;
  const top=(bin.y||0)+(bin.height||0)+(bin.catch||0.18);
  const bottom=(bin.y||0)-0.08;
  const radius=bin.radius||0.3;
  return dx*dx+dz*dz<=radius*radius&&y<=top&&y>=bottom;
}

export function hitCircle(x,z,target,radius){
  const dx=x-target.x;
  const dz=z-target.z;
  const r=radius==null?target.radius:radius;
  return dx*dx+dz*dz<=r*r;
}

export function toolReachable(home,holdY=HOLD_PLANE_Y,maxLift=0.45){
  return Math.abs((home.y||0)-holdY)<=maxLift;
}

function emptyState(){
  return {
    phase:PHASE.CUT_SCALLION,
    transitioning:false,
    pendingPhase:null,
    scallionCuts:0,
    carrotCuts:0,
    held:null,
    shovelLoaded:null,
    saltLoaded:false,
    scallionInPot:false,
    carrotInPot:false,
    saltInPot:0,
    stirRadians:0,
    stirLaps:0,
    stirProgress:0,
    tasted:false,
    finished:false,
    cutFlash:0,
    lastPour:null,
    lastSaltPour:0,
    tasteFlash:0,
    hint:hintFor(PHASE.CUT_SCALLION)
  };
}

function isReadyToStir(state){
  return !!(state.scallionInPot&&state.carrotInPot&&state.saltInPot>=SALT_SCOOPS_NEEDED);
}

export function dockActions(state){
  const actions=[];
  if(state.transitioning){
    actions.push({id:'wait',label:'正在转到下一步…',enabled:false});
  }else if(state.phase===PHASE.CUT_SCALLION){
    actions.push({id:'cut',label:'切菜',enabled:state.scallionCuts<CUTS_NEEDED});
  }else if(state.phase===PHASE.POT_SCALLION){
    actions.push({id:'pick-shovel',label:'拿起铲子',enabled:state.held!=='shovel'});
    actions.push({id:'scoop-pile',label:'铲起葱',enabled:state.held==='shovel'&&!state.shovelLoaded&&!state.scallionInPot});
    actions.push({id:'pour-pot',label:'倒进锅里',enabled:state.held==='shovel'&&state.shovelLoaded==='scallion'});
  }else if(state.phase===PHASE.CUT_CARROT){
    actions.push({id:'cut',label:'切菜',enabled:state.carrotCuts<CUTS_NEEDED});
  }else if(state.phase===PHASE.POT_FINISH){
    if(isReadyToStir(state)){
      actions.push({id:'stir-hint',label:'请绕锅心搅拌',enabled:false});
    }else{
      actions.push({id:'pick-shovel',label:'拿起铲子',enabled:state.held!=='shovel'&&!state.carrotInPot});
      actions.push({id:'scoop-pile',label:'铲起胡萝卜',enabled:state.held==='shovel'&&!state.shovelLoaded&&!state.carrotInPot});
      actions.push({id:'pour-pot',label:'倒进锅里',enabled:state.held==='shovel'&&state.shovelLoaded==='carrot'});
      actions.push({id:'pick-salt-spoon',label:'拿起盐勺',enabled:state.held!=='salt-spoon'&&state.saltInPot<SALT_SCOOPS_NEEDED});
      actions.push({id:'scoop-salt',label:'从盐盒舀盐',enabled:state.held==='salt-spoon'&&!state.saltLoaded&&state.saltInPot<SALT_SCOOPS_NEEDED});
      actions.push({id:'pour-salt',label:'把盐倒进锅',enabled:state.held==='salt-spoon'&&state.saltLoaded});
    }
  }else if(state.phase===PHASE.TASTE){
    actions.push({id:'taste',label:'品尝这碗汤',enabled:!state.tasted});
  }
  actions.push({id:'restart',label:'重开',enabled:true});
  return actions;
}

export function createCookGame(){
  let state=emptyState();
  const stir=createStirTracker({cx:LAYOUT.pot.pot.x,cz:LAYOUT.pot.pot.z});

  function snapshot(){
    const copy={
      ...state,
      readyToStir:isReadyToStir(state),
      cutsNeeded:CUTS_NEEDED,
      saltNeeded:SALT_SCOOPS_NEEDED,
      stirNeeded:STIR_LAPS_NEEDED,
      actions:dockActions(state)
    };
    return copy;
  }

  function setHint(text){
    state.hint=text;
  }

  function fail(reason,hint){
    if(hint)setHint(hint);
    return {ok:false,reason,state:snapshot()};
  }

  function requestTransition(next,hint){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    if(state.phase===next||state.pendingPhase===next)return fail('already-transitioning');
    state.transitioning=true;
    state.pendingPhase=next;
    state.held=null;
    state.shovelLoaded=null;
    state.saltLoaded=false;
    if(hint)setHint(hint);
    return {ok:true,transition:next,state:snapshot()};
  }

  function finishTransition(){
    if(!state.transitioning||!state.pendingPhase){
      return {ok:false,reason:'no-transition',state:snapshot()};
    }
    state.phase=state.pendingPhase;
    state.pendingPhase=null;
    state.transitioning=false;
    state.held=null;
    state.shovelLoaded=null;
    state.saltLoaded=false;
    if(state.phase===PHASE.POT_FINISH)stir.reset();
    setHint(hintFor(state.phase,{readyToStir:isReadyToStir(state)}));
    return {ok:true,phase:state.phase,state:snapshot()};
  }

  function cut(source='button'){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    const onScallion=state.phase===PHASE.CUT_SCALLION;
    const onCarrot=state.phase===PHASE.CUT_CARROT;
    if(!onScallion&&!onCarrot){
      return fail('wrong-phase','现在不是切菜的步骤。');
    }
    if(onScallion){
      if(state.scallionCuts>=CUTS_NEEDED)return fail('already-cut','大葱已经切好了，马上转到锅边。');
      state.scallionCuts+=1;
      state.cutFlash+=1;
      if(state.scallionCuts>=CUTS_NEEDED){
        setHint('大葱切好了，正在转到锅边。');
        return requestTransition(PHASE.POT_SCALLION,'大葱切好了，正在转到锅边。锅里是白色的汤，请把葱铲进锅里。');
      }
      setHint(`已切大葱 ${state.scallionCuts}/${CUTS_NEEDED} 下。再切 ${CUTS_NEEDED-state.scallionCuts} 下。`);
      return {ok:true,cuts:state.scallionCuts,source,state:snapshot()};
    }
    if(state.carrotCuts>=CUTS_NEEDED)return fail('already-cut','胡萝卜已经切好了，马上回到锅边。');
    state.carrotCuts+=1;
    state.cutFlash+=1;
    if(state.carrotCuts>=CUTS_NEEDED){
      setHint('胡萝卜切好了，正在回到锅边。');
      return requestTransition(PHASE.POT_FINISH,'胡萝卜切好了，正在回到锅边。锅里还留着刚才的葱。');
    }
    setHint(`已切胡萝卜 ${state.carrotCuts}/${CUTS_NEEDED} 下。再切 ${CUTS_NEEDED-state.carrotCuts} 下。`);
    return {ok:true,cuts:state.carrotCuts,source,state:snapshot()};
  }

  function pickShovel(){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    if(state.phase!==PHASE.POT_SCALLION&&state.phase!==PHASE.POT_FINISH){
      return fail('wrong-phase','现在还不用铲子。');
    }
    if(state.phase===PHASE.POT_FINISH&&state.carrotInPot&&!isReadyToStir(state)&&state.held!=='shovel'){
      // still allow if carrot not in pot; if already in pot, shovel not needed
    }
    if(state.phase===PHASE.POT_FINISH&&state.carrotInPot){
      return fail('already-in-pot','胡萝卜已经在锅里了，接下来请舀盐。');
    }
    if(state.held==='shovel')return fail('already-holding','铲子已经拿在手里。');
    state.held='shovel';
    state.saltLoaded=false;
    setHint(state.phase===PHASE.POT_SCALLION
      ?'铲子已拿起。对着旁边切好的葱点「铲起葱」。'
      :'铲子已拿起。对着旁边的胡萝卜点「铲起胡萝卜」。');
    return {ok:true,state:snapshot()};
  }

  function scoopPile(){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    const want=state.phase===PHASE.POT_SCALLION?'scallion':state.phase===PHASE.POT_FINISH?'carrot':null;
    if(!want)return fail('wrong-phase','现在不能铲菜。');
    if(state.held!=='shovel')return fail('need-shovel','请先拿起铲子，再去铲菜。');
    if(state.shovelLoaded)return fail('already-loaded','铲子里已经有菜了，先倒进锅里。');
    if(want==='scallion'&&state.scallionInPot)return fail('already-in-pot','葱已经在锅里了。');
    if(want==='carrot'&&state.carrotInPot)return fail('already-in-pot','胡萝卜已经在锅里了。');
    state.shovelLoaded=want;
    setHint(want==='scallion'?'已经铲起葱，把它倒进锅里。':'已经铲起胡萝卜，把它倒进锅里。');
    return {ok:true,loaded:want,state:snapshot()};
  }

  function pourPot(){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    if(state.phase!==PHASE.POT_SCALLION&&state.phase!==PHASE.POT_FINISH){
      return fail('wrong-phase','现在不能往锅里倒菜。');
    }
    if(state.held!=='shovel')return fail('need-shovel','请先拿起铲子。');
    if(!state.shovelLoaded)return fail('empty-shovel','铲子是空的。请先把菜铲起来，再倒进锅里。');
    const kind=state.shovelLoaded;
    if(kind==='scallion'){
      if(state.phase!==PHASE.POT_SCALLION)return fail('wrong-phase');
      state.scallionInPot=true;
      state.shovelLoaded=null;
      state.held=null;
      state.lastPour={kind:'scallion'};
      setHint('葱已经倒进白色的汤里，正在回到厨房桌子。');
      return requestTransition(PHASE.CUT_CARROT,'葱已经倒进锅里。正在回到厨房桌子切胡萝卜。');
    }
    state.carrotInPot=true;
    state.shovelLoaded=null;
    state.held=null;
    state.lastPour={kind:'carrot'};
    if(isReadyToStir(state)){
      setHint(hintFor(PHASE.POT_FINISH,{readyToStir:true}));
    }else{
      setHint(`胡萝卜已经下锅。还需要把盐舀进锅里，现在是 ${state.saltInPot}/${SALT_SCOOPS_NEEDED} 勺。`);
    }
    return {ok:true,poured:'carrot',state:snapshot()};
  }

  function pickSaltSpoon(){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    if(state.phase!==PHASE.POT_FINISH)return fail('wrong-phase','盐盒会在第二次回到锅边时出现。');
    if(state.saltInPot>=SALT_SCOOPS_NEEDED)return fail('salt-done','3 勺盐已经下锅了。');
    if(state.held==='salt-spoon')return fail('already-holding','盐勺已经拿在手里。');
    state.held='salt-spoon';
    state.shovelLoaded=null;
    setHint('盐勺已拿起。对准盐盒点「从盐盒舀盐」，不要点空处。');
    return {ok:true,state:snapshot()};
  }

  function scoopSalt({fromBox=false}={}){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    if(state.phase!==PHASE.POT_FINISH)return fail('wrong-phase','现在还不能舀盐。');
    if(state.held!=='salt-spoon')return fail('need-spoon','请先拿起盐勺，再对准盐盒舀盐。');
    if(!fromBox)return fail('miss-box','请对准盐盒舀盐。点到空处不算一勺。');
    if(state.saltLoaded)return fail('already-loaded','勺里已经有盐了，先倒进锅里。');
    if(state.saltInPot>=SALT_SCOOPS_NEEDED)return fail('salt-done','3 勺盐已经下锅了。');
    state.saltLoaded=true;
    setHint(`已舀起第 ${state.saltInPot+1} 勺盐，请把它倒进锅里。还没倒进锅的不算。`);
    return {ok:true,loaded:true,state:snapshot()};
  }

  function pourSalt(){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    if(state.phase!==PHASE.POT_FINISH)return fail('wrong-phase');
    if(state.held!=='salt-spoon')return fail('need-spoon','请先拿起盐勺。');
    if(!state.saltLoaded)return fail('empty-spoon','勺里没有盐。请先从盐盒舀起来，再倒进锅。');
    state.saltLoaded=false;
    state.saltInPot+=1;
    state.lastSaltPour+=1;
    if(state.saltInPot>=SALT_SCOOPS_NEEDED&&isReadyToStir(state)){
      setHint(hintFor(PHASE.POT_FINISH,{readyToStir:true}));
    }else if(state.saltInPot>=SALT_SCOOPS_NEEDED){
      setHint('3 勺盐都已下锅。请再把胡萝卜铲进锅，然后就可以搅拌。');
    }else{
      setHint(`已下盐 ${state.saltInPot}/${SALT_SCOOPS_NEEDED} 勺。请再从盐盒舀下一勺并倒进锅。`);
    }
    return {ok:true,saltInPot:state.saltInPot,state:snapshot()};
  }

  function stirSample(x,z){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    if(state.phase!==PHASE.POT_FINISH)return fail('wrong-phase','现在还不能搅拌。');
    if(!isReadyToStir(state)){
      return fail('not-ready','大葱、胡萝卜和 3 勺盐都下锅后，才能搅拌。');
    }
    const result=stir.sample(x,z);
    state.stirRadians=result.radians;
    state.stirLaps=Math.min(STIR_LAPS_NEEDED,result.laps);
    state.stirProgress=result.progress;
    if(result.laps>=STIR_LAPS_NEEDED){
      setHint('已经搅拌 5 整圈，正在请你品尝这碗汤。');
      return requestTransition(PHASE.TASTE,'已经搅拌 5 整圈。请点「品尝这碗汤」。');
    }
    setHint(`正在搅拌：${state.stirLaps}/${STIR_LAPS_NEEDED} 圈。请绕着锅心转，来回晃不会多算圈。`);
    return {ok:true,...result,state:snapshot()};
  }

  function stirEnd(){
    const result=stir.endStroke();
    state.stirRadians=result.radians;
    state.stirLaps=Math.min(STIR_LAPS_NEEDED,result.laps);
    state.stirProgress=result.progress;
    return {ok:true,...result,state:snapshot()};
  }

  function taste(){
    if(state.transitioning)return fail('transitioning','请等这一步画面转过去再操作。');
    if(state.phase!==PHASE.TASTE){
      if(state.phase===PHASE.DONE)return fail('already-done','已经品尝过了。');
      return fail('not-ready','请先把菜和盐都下锅，并搅拌满 5 圈，再品尝。');
    }
    if(state.tasted)return fail('already-done','已经品尝过了。');
    state.tasted=true;
    state.tasteFlash+=1;
    state.phase=PHASE.DONE;
    state.finished=true;
    setHint(hintFor(PHASE.DONE));
    return {ok:true,finished:true,state:snapshot()};
  }

  function reset(){
    state=emptyState();
    stir.reset();
    return snapshot();
  }

  function interact(action,payload={}){
    if(action==='restart')return {ok:true,state:reset()};
    if(action==='cut')return cut(payload.source||'button');
    if(action==='pick-shovel')return pickShovel();
    if(action==='scoop-pile')return scoopPile();
    if(action==='pour-pot')return pourPot();
    if(action==='pick-salt-spoon')return pickSaltSpoon();
    if(action==='scoop-salt')return scoopSalt({fromBox:payload.fromBox??payload.source==='button'});
    if(action==='pour-salt')return pourSalt();
    if(action==='stir-sample')return stirSample(payload.x,payload.z);
    if(action==='stir-end')return stirEnd();
    if(action==='taste')return taste();
    if(action==='finish-transition')return finishTransition();
    return fail('unknown-action');
  }

  function pickFromPoint(x,z,y,scene){
    if(scene==='table'){
      if(hitCircle(x,z,LAYOUT.table.vegetable))return 'vegetable';
      if(hitCircle(x,z,LAYOUT.table.knife))return 'knife';
      return null;
    }
    if(inOpening(x,z,y,LAYOUT.pot.pot))return 'pot';
    if(hitCircle(x,z,LAYOUT.pot.pile))return 'pile';
    if(hitCircle(x,z,LAYOUT.pot.shovelHome)&&state.held!=='shovel')return 'shovel';
    if(state.phase===PHASE.POT_FINISH){
      if(hitCircle(x,z,LAYOUT.pot.saltBox))return 'salt-box';
      if(hitCircle(x,z,LAYOUT.pot.saltSpoonHome)&&state.held!=='salt-spoon')return 'salt-spoon';
    }
    return null;
  }

  function handlePick(target){
    if(!target){
      if(state.phase===PHASE.POT_FINISH&&state.held==='salt-spoon'&&!state.saltLoaded){
        return scoopSalt({fromBox:false});
      }
      return fail('miss','请点到要操作的对象上。');
    }
    if(target==='vegetable'||target==='knife')return cut('scene');
    if(target==='shovel')return pickShovel();
    if(target==='pile')return scoopPile();
    if(target==='pot'){
      if(state.held==='shovel')return pourPot();
      if(state.held==='salt-spoon')return pourSalt();
      if(state.phase===PHASE.TASTE)return taste();
      return fail('empty-pot','请先用铲子或盐勺把东西倒进锅里。');
    }
    if(target==='salt-spoon')return pickSaltSpoon();
    if(target==='salt-box')return scoopSalt({fromBox:true});
    return fail('unknown-target');
  }

  return {
    snapshot,
    reset,
    interact,
    cut,
    pickShovel,
    scoopPile,
    pourPot,
    pickSaltSpoon,
    scoopSalt,
    pourSalt,
    stirSample,
    stirEnd,
    taste,
    finishTransition,
    pickFromPoint,
    handlePick
  };
}
