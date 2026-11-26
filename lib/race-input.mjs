export function createRaceInput(root=document){
  const keys = new Set();
  const state = {throttle:0, brake:0, steer:0};
  const held = {throttle:false, brake:false, left:false, right:false};

  function sync(){
    const left = keys.has('KeyA') || keys.has('ArrowLeft') || held.left;
    const right = keys.has('KeyD') || keys.has('ArrowRight') || held.right;
    state.throttle = (keys.has('KeyW') || keys.has('ArrowUp') || held.throttle) ? 1 : 0;
    state.brake = (keys.has('KeyS') || keys.has('ArrowDown') || keys.has('Space') || held.brake) ? 1 : 0;
    state.steer = (right ? 1 : 0) + (left ? -1 : 0);
    return state;
  }

  function onKey(ev, down){
    if(ev.code === 'Space' || ev.code.startsWith('Arrow') || ev.code === 'KeyW' || ev.code === 'KeyA' || ev.code === 'KeyS' || ev.code === 'KeyD'){
      ev.preventDefault();
    }
    if(down) keys.add(ev.code);
    else keys.delete(ev.code);
    sync();
  }

  const down = ev => onKey(ev, true);
  const up = ev => onKey(ev, false);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  function bindHold(id, flag){
    const el = root.getElementById ? root.getElementById(id) : root.querySelector('#' + id);
    if(!el) return;
    const start = ev => { ev.preventDefault(); held[flag] = true; sync(); };
    const end = ev => { ev.preventDefault(); held[flag] = false; sync(); };
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointerleave', end);
    el.addEventListener('pointercancel', end);
  }
  bindHold('pedal-throttle', 'throttle');
  bindHold('pedal-brake', 'brake');
  bindHold('steer-left', 'left');
  bindHold('steer-right', 'right');

  function read(){
    return sync();
  }

  function dispose(){
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    keys.clear();
    held.throttle = held.brake = held.left = held.right = false;
  }

  return {read, dispose, state};
}
