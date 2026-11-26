export const WASH_BUILD_ID = 'wash-20261114c';
export const FAUCET_EVENT_DEDUP_MS = 400;

export function faucetButtonLabel(faucetOn){
  return faucetOn ? '水龙头：开' : '水龙头：关';
}

export function faucetFeedback(faucetOn){
  return faucetOn
    ? '水龙头已打开，水正从画面顶端流下来。'
    : '水龙头已关上，停止注水。';
}

function isPrimaryPointer(event){
  if(!event)return true;
  if(event.button == null)return true;
  return event.button === 0;
}

export function bindFaucetControls(root, onActivate, clock = () => Date.now()){
  if(!root || typeof root.querySelectorAll !== 'function'){
    throw new Error('bindFaucetControls needs a root with querySelectorAll');
  }
  if(typeof onActivate !== 'function'){
    throw new Error('bindFaucetControls needs an onActivate function');
  }
  const buttons = [...root.querySelectorAll('[data-faucet-toggle]')];
  let last = 0;
  function handle(event){
    if(!isPrimaryPointer(event))return {ignored: true, reason: 'non-primary'};
    const now = clock();
    if(now - last < FAUCET_EVENT_DEDUP_MS){
      event?.preventDefault?.();
      return {ignored: true, reason: 'dedup'};
    }
    last = now;
    event?.preventDefault?.();
    event?.stopPropagation?.();
    onActivate(event || null);
    return {ignored: false};
  }
  for(const button of buttons){
    button.addEventListener('pointerdown', handle);
    button.addEventListener('click', handle);
  }
  return {
    buttons,
    handle,
    unbind(){
      for(const button of buttons){
        button.removeEventListener('pointerdown', handle);
        button.removeEventListener('click', handle);
      }
    }
  };
}

export function syncFaucetButtons(root, faucetOn){
  const label = faucetButtonLabel(faucetOn);
  const pressed = String(!!faucetOn);
  const buttons = root && typeof root.querySelectorAll === 'function'
    ? [...root.querySelectorAll('[data-faucet-toggle]')]
    : [];
  for(const button of buttons){
    button.textContent = label;
    button.setAttribute('aria-pressed', pressed);
  }
  return {label, pressed: !!faucetOn, count: buttons.length};
}
