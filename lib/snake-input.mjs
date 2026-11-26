const STICK_DEADZONE = 0.2;

function eventPoint(event, id){
  if(event.touches || event.changedTouches){
    const list = [...(event.touches || []), ...(event.changedTouches || [])];
    const found = id == null ? list[0] : list.find(t => 't' + t.identifier === id);
    return found ? {id: 't' + found.identifier, x: found.clientX, y: found.clientY} : null;
  }
  if(typeof event.clientX === 'number'){
    return {id: 'p' + event.pointerId, x: event.clientX, y: event.clientY};
  }
  return null;
}

export function createSnakeInput(canvas, options={}){
  const state = {
    heading: 0, boost: false, pointer: false, px: 0, py: 0, keys: new Set(),
    stickId: null, stickActive: false, stickHeading: null, paused: false, preferStick: false
  };
  const stick = options.stick || document.getElementById('stick');
  const knob = options.knob || document.getElementById('stick-knob');

  function pointFromCanvas(event){
    if(state.preferStick) return;
    const t = event.touches ? event.touches[0] : event;
    if(!t) return;
    const rect = canvas.getBoundingClientRect();
    state.px = t.clientX - rect.left - rect.width/2;
    state.py = t.clientY - rect.top - rect.height/2;
    state.pointer = true;
  }

  function setKnob(x, y){
    if(!knob) return;
    knob.style.transform = `translate(${x}px, ${y}px)`;
  }

  function resetKnob(){
    setKnob(0, 0);
  }

  function applyStick(pt){
    if(!stick || !pt || state.paused) return;
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width/2;
    const cy = rect.top + rect.height/2;
    const dx = pt.x - cx;
    const dy = pt.y - cy;
    const radius = Math.max(24, rect.width/2);
    const mag = Math.hypot(dx, dy);
    const clamp = radius * 0.55;
    const scale = mag > clamp && mag > 0 ? clamp / mag : 1;
    setKnob(dx * scale, dy * scale);
    if(mag < radius * STICK_DEADZONE){
      state.stickActive = true;
      return;
    }
    state.stickHeading = Math.atan2(dy, dx);
    state.stickActive = true;
  }

  function startStick(event){
    if(state.paused){ event.preventDefault?.(); return; }
    if(state.stickId != null) return;
    const pt = eventPoint(event, null);
    if(!pt) return;
    state.stickId = pt.id;
    applyStick(pt);
    if(stick && event.pointerId != null && stick.setPointerCapture){
      try{ stick.setPointerCapture(event.pointerId); }catch{}
    }
    event.preventDefault?.();
  }

  function moveStick(event){
    if(state.stickId == null) return;
    const pt = eventPoint(event, state.stickId);
    if(!pt) return;
    applyStick(pt);
    event.preventDefault?.();
  }

  function endStick(event){
    if(state.stickId == null) return;
    const ended = event.touches
      ? [...(event.changedTouches || [])].some(t => 't' + t.identifier === state.stickId)
      : (event.pointerId == null || ('p' + event.pointerId) === state.stickId);
    if(!ended) return;
    state.stickId = null;
    state.stickActive = false;
    resetKnob();
    event.preventDefault?.();
  }

  canvas.addEventListener('mousemove', event => {
    if(state.preferStick) return;
    if(event.buttons || state.pointer) pointFromCanvas(event);
    else {
      const rect = canvas.getBoundingClientRect();
      state.px = event.clientX - rect.left - rect.width/2;
      state.py = event.clientY - rect.top - rect.height/2;
      state.pointer = true;
    }
  });
  canvas.addEventListener('mousedown', event => pointFromCanvas(event));
  window.addEventListener('mouseup', () => { /* keep last pointer heading */ });
  canvas.addEventListener('touchstart', event => { pointFromCanvas(event); event.preventDefault(); }, {passive:false});
  canvas.addEventListener('touchmove', event => { pointFromCanvas(event); event.preventDefault(); }, {passive:false});
  canvas.addEventListener('touchend', event => { if(!event.touches.length) state.boost = false; });

  window.addEventListener('keydown', event => {
    if(state.paused && event.code !== 'Escape' && event.code !== 'KeyP'){
      if(event.code === 'Space') event.preventDefault();
      return;
    }
    state.keys.add(event.code);
    if(event.code === 'Space'){ state.boost = true; event.preventDefault(); }
  });
  window.addEventListener('keyup', event => {
    state.keys.delete(event.code);
    if(event.code === 'Space') state.boost = false;
  });

  const boostBtn = options.boostBtn || document.getElementById('boost-btn');
  if(boostBtn){
    const on = event => { if(state.paused){ event?.preventDefault?.(); return; } state.boost = true; };
    const off = () => { state.boost = false; };
    boostBtn.addEventListener('mousedown', on);
    boostBtn.addEventListener('mouseup', off);
    boostBtn.addEventListener('mouseleave', off);
    boostBtn.addEventListener('touchstart', event => { on(event); event.preventDefault(); }, {passive:false});
    boostBtn.addEventListener('touchend', off);
    boostBtn.addEventListener('touchcancel', off);
  }

  if(stick){
    const opts = {passive:false};
    stick.addEventListener('pointerdown', startStick);
    stick.addEventListener('pointermove', moveStick);
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);
    stick.addEventListener('lostpointercapture', endStick);
    stick.addEventListener('touchstart', startStick, opts);
    stick.addEventListener('touchmove', moveStick, opts);
    stick.addEventListener('touchend', endStick, opts);
    stick.addEventListener('touchcancel', endStick, opts);
    resetKnob();
  }

  function refreshPreferStick(){
    state.preferStick = !!(stick && !stick.hidden && (options.forceStick || (typeof window !== 'undefined' && window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches || window.matchMedia('(max-width: 900px)').matches))));
  }
  refreshPreferStick();
  if(typeof window !== 'undefined'){
    window.addEventListener('resize', refreshPreferStick);
    window.addEventListener('orientationchange', refreshPreferStick);
  }

  return {
    state,
    STICK_DEADZONE,
    setPaused(on){
      state.paused = !!on;
      if(state.paused){
        state.boost = false;
        state.stickId = null;
        state.stickActive = false;
        resetKnob();
      }
    },
    setPreferStick(on){ state.preferStick = !!on; },
    refreshPreferStick,
    read(currentHeading){
      let heading = currentHeading;
      if(state.keys.has('ArrowUp') || state.keys.has('KeyW') || state.keys.has('ArrowDown') || state.keys.has('KeyS') || state.keys.has('ArrowLeft') || state.keys.has('KeyA') || state.keys.has('ArrowRight') || state.keys.has('KeyD')){
        let x=0,y=0;
        if(state.keys.has('ArrowRight')||state.keys.has('KeyD')) x+=1;
        if(state.keys.has('ArrowLeft')||state.keys.has('KeyA')) x-=1;
        if(state.keys.has('ArrowDown')||state.keys.has('KeyS')) y+=1;
        if(state.keys.has('ArrowUp')||state.keys.has('KeyW')) y-=1;
        if(x||y) heading = Math.atan2(y,x);
      }else if(state.stickHeading != null){
        heading = state.stickHeading;
      }else if(state.pointer && !state.preferStick){
        heading = Math.atan2(state.py, state.px);
      }
      return {heading, boost: state.paused ? false : state.boost};
    }
  };
}
