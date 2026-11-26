import {COOK_BUILD_ID, dockActions} from './cook-soup.mjs';

export {COOK_BUILD_ID};

export const COOK_EVENT_DEDUP_MS=400;

export function bindDockActions(root,onAction,clock=()=>Date.now()){
  const buttons=[...root.querySelectorAll('[data-cook-action]')];
  const handlers=new Map();
  const lastAt=new Map();
  for(const button of buttons){
    const action=button.getAttribute('data-cook-action');
    const handle=event=>{
      if(event&&event.button!=null&&event.button!==0)return;
      event?.preventDefault?.();
      event?.stopPropagation?.();
      if(button.disabled)return;
      const now=clock();
      if(now-(lastAt.get(action)||0)<COOK_EVENT_DEDUP_MS)return;
      lastAt.set(action,now);
      onAction(action,{source:'button'});
    };
    button.addEventListener('pointerdown',handle);
    button.addEventListener('click',handle);
    handlers.set(button,handle);
  }
  return {
    buttons,
    unbind(){
      for(const [button,handle] of handlers){
        button.removeEventListener('pointerdown',handle);
        button.removeEventListener('click',handle);
      }
    }
  };
}

export function syncDockActions(root,state){
  const wanted=new Set(dockActions(state).filter(item=>item.id!=='wait'&&item.id!=='stir-hint').map(item=>item.id));
  const buttons=[...root.querySelectorAll('[data-cook-action]')];
  for(const button of buttons){
    const action=button.getAttribute('data-cook-action');
    const match=state.actions.find(item=>item.id===action);
    if(action==='restart'){
      button.hidden=false;
      button.disabled=false;
      continue;
    }
    if(!match){
      button.hidden=true;
      button.disabled=true;
      continue;
    }
    button.hidden=false;
    button.disabled=!match.enabled||!!state.transitioning;
    if(match.label)button.textContent=match.label;
  }
  return {visible:[...wanted]};
}

export function progressCopy(state){
  if(state.phase==='cut-scallion')return {label:'切大葱',value:`${state.scallionCuts}/${state.cutsNeeded}`};
  if(state.phase==='pot-scallion')return {label:'葱已入锅',value:state.scallionInPot?'1/1':'0/1'};
  if(state.phase==='cut-carrot')return {label:'切胡萝卜',value:`${state.carrotCuts}/${state.cutsNeeded}`};
  if(state.phase==='pot-finish'){
    if(state.readyToStir)return {label:'搅拌圈数',value:`${state.stirLaps}/${state.stirNeeded}`};
    return {label:'盐已入锅',value:`${state.saltInPot}/${state.saltNeeded}`};
  }
  if(state.phase==='taste')return {label:'品尝',value:'待品尝'};
  if(state.phase==='done')return {label:'品尝',value:'已完成'};
  return {label:'进度',value:''};
}
