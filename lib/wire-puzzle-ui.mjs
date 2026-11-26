import {WIRE_BUILD_ID, WIRE_EVENT_DEDUP_MS, dockActions} from './wire-puzzle.mjs';

export {WIRE_BUILD_ID, WIRE_EVENT_DEDUP_MS};

export function bindWireActions(root,onAction,clock=()=>Date.now()){
  const buttons=[...root.querySelectorAll('[data-wire-action]')];
  const handlers=new Map();
  let last=0;
  for(const button of buttons){
    const handle=event=>{
      if(event&&event.button!=null&&event.button!==0)return;
      event?.preventDefault?.();
      event?.stopPropagation?.();
      if(button.disabled||button.hidden)return;
      const now=clock();
      if(now-last<WIRE_EVENT_DEDUP_MS)return;
      last=now;
      const action=button.getAttribute('data-wire-action');
      onAction(action,{
        source:'button',
        wireId:button.getAttribute('data-wire-id')||undefined,
        portId:button.getAttribute('data-port-id')||undefined
      });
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

export function syncWireActions(root,state){
  const wanted=dockActions(state);
  const buttons=[...root.querySelectorAll('[data-wire-action]')];
  for(const button of buttons){
    const action=button.getAttribute('data-wire-action');
    if(action==='restart'){
      button.hidden=false;
      button.disabled=false;
      continue;
    }
    const wireId=button.getAttribute('data-wire-id');
    const portId=button.getAttribute('data-port-id');
    const match=wanted.find(item=>{
      if(item.action!==action)return false;
      if(wireId&&item.wireId!==wireId)return false;
      if(portId&&item.portId!==portId)return false;
      return true;
    });
    if(!match){
      button.hidden=true;
      button.disabled=true;
      button.setAttribute('aria-pressed','false');
      continue;
    }
    button.hidden=false;
    button.disabled=!match.enabled;
    button.textContent=match.label;
    button.setAttribute('aria-pressed',String(!!match.pressed));
  }
}
