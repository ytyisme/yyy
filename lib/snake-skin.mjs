import {SKIN_W, SKIN_H, SKIN_MAX_COLORS, SKIN_MAX_JSON, STORAGE_KEY} from './snake-const.mjs';

const HEX = '0123456789ABCDEF';

export function defaultSkin(){
  const colors = ['#2bb673', '#1e8a54', '#e8f7ee', '#0d3b24'];
  let cells = '';
  for(let y=0;y<SKIN_H;y++){
    for(let x=0;x<SKIN_W;x++){
      if(y<2 || y>=SKIN_H-2) cells += '2';
      else if((x+y)%8<3) cells += '1';
      else cells += '0';
    }
  }
  return {w:SKIN_W, h:SKIN_H, colors, cells};
}

export function validateSkin(raw){
  if(!raw || typeof raw !== 'object') throw new Error('皮肤格式无效');
  const packed = JSON.stringify(raw);
  if(new TextEncoder().encode(packed).length > SKIN_MAX_JSON) throw new Error('皮肤过大');
  const w = raw.w|0, h = raw.h|0;
  if(w !== SKIN_W || h !== SKIN_H) throw new Error('皮肤尺寸无效');
  if(!Array.isArray(raw.colors) || raw.colors.length < 1 || raw.colors.length > SKIN_MAX_COLORS) throw new Error('皮肤颜色无效');
  const colors = raw.colors.map(item => {
    if(typeof item !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(item)) throw new Error('皮肤颜色无效');
    return '#' + item.slice(1).toLowerCase();
  });
  if(typeof raw.cells !== 'string' || raw.cells.length !== w*h) throw new Error('皮肤图案无效');
  let cells = '';
  for(const ch of raw.cells.toUpperCase()){
    const idx = HEX.indexOf(ch);
    if(idx < 0 || idx >= colors.length) throw new Error('皮肤图案无效');
    cells += HEX[idx];
  }
  return {w, h, colors, cells};
}

export function loadSavedSkin(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return defaultSkin();
    return validateSkin(JSON.parse(raw));
  }catch{
    return defaultSkin();
  }
}

export function saveSkin(skin){
  const clean = validateSkin(skin);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  return clean;
}

export function colorAt(skin, u, v){
  const x = Math.max(0, Math.min(skin.w-1, Math.floor((u % 1 + 1) % 1 * skin.w)));
  const y = Math.max(0, Math.min(skin.h-1, Math.floor(Math.max(0, Math.min(1, v)) * (skin.h-1))));
  const idx = parseInt(skin.cells[y*skin.w + x], 16);
  return skin.colors[idx] || skin.colors[0];
}

export function createSkinEditor(root, onChange){
  let skin = loadSavedSkin();
  let colorIndex = 0;
  let brush = 1;
  let erase = false;
  let painting = false;

  root.innerHTML = '';
  const tools = document.createElement('div');
  tools.className = 'skin-tools';
  const palette = document.createElement('div');
  palette.className = 'skin-palette';
  const canvas = document.createElement('canvas');
  canvas.width = SKIN_W;
  canvas.height = SKIN_H;
  canvas.className = 'skin-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '蛇皮肤画板');
  const preview = document.createElement('canvas');
  preview.width = 220;
  preview.height = 64;
  preview.className = 'skin-preview';
  const buttons = document.createElement('div');
  buttons.className = 'skin-actions';

  function swatch(i){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'skin-swatch' + (i===colorIndex ? ' on' : '');
    b.style.background = skin.colors[i];
    b.title = '选色';
    b.addEventListener('click', () => { colorIndex = i; erase = false; paintTools(); });
    return b;
  }

  function paintTools(){
    palette.replaceChildren();
    skin.colors.forEach((_,i) => palette.append(swatch(i)));
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = skin.colors[colorIndex] || '#2bb673';
    picker.title = '自定义颜色';
    picker.addEventListener('input', () => {
      if(skin.colors.length < SKIN_MAX_COLORS && !skin.colors.includes(picker.value)){
        // recolor current slot
      }
      skin.colors[colorIndex] = picker.value;
      draw();
      onChange?.(skin);
    });
    palette.append(picker);
    buttons.replaceChildren();
    const mk = (label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', fn);
      buttons.append(b);
      return b;
    };
    mk(brush===1?'细笔':'粗笔', () => { brush = brush===1?2:1; paintTools(); });
    const eraseBtn = mk(erase?'画笔':'橡皮', () => { erase = !erase; paintTools(); });
    eraseBtn.setAttribute('aria-pressed', String(erase));
    mk('清空', () => { skin.cells = '0'.repeat(SKIN_W*SKIN_H); draw(); onChange?.(skin); });
    mk('保存到本机', () => { try{ skin = saveSkin(skin); onChange?.(skin); }catch(err){ alert(err.message); } });
  }

  function draw(){
    const ctx = canvas.getContext('2d');
    for(let y=0;y<SKIN_H;y++){
      for(let x=0;x<SKIN_W;x++){
        const idx = parseInt(skin.cells[y*SKIN_W+x], 16) || 0;
        ctx.fillStyle = skin.colors[idx] || '#000';
        ctx.fillRect(x,y,1,1);
      }
    }
    const p = preview.getContext('2d');
    p.clearRect(0,0,preview.width,preview.height);
    p.fillStyle = '#0d1a14';
    p.fillRect(0,0,preview.width,preview.height);
    const path = [];
    for(let i=0;i<18;i++){
      const t = i/17;
      path.push({x: 18+t*190, y: 32 + Math.sin(t*6)*10});
    }
    for(let i=path.length-1;i>=0;i--){
      const u = i/path.length;
      p.beginPath();
      p.fillStyle = colorAt(skin, u, 0.5);
      p.arc(path[i].x, path[i].y, i===0?8:6, 0, Math.PI*2);
      p.fill();
    }
  }

  function paintAt(event){
    const rect = canvas.getBoundingClientRect();
    const pt = event.touches ? event.touches[0] : event;
    const x = Math.floor((pt.clientX - rect.left) / rect.width * SKIN_W);
    const y = Math.floor((pt.clientY - rect.top) / rect.height * SKIN_H);
    const idx = erase ? 0 : colorIndex;
    const cells = skin.cells.split('');
    const r = brush-1;
    for(let oy=-r;oy<=r;oy++){
      for(let ox=-r;ox<=r;ox++){
        const xx = x+ox, yy = y+oy;
        if(xx<0||yy<0||xx>=SKIN_W||yy>=SKIN_H) continue;
        cells[yy*SKIN_W+xx] = HEX[idx];
      }
    }
    skin.cells = cells.join('');
    draw();
    onChange?.(skin);
  }

  function start(event){ event.preventDefault(); painting = true; paintAt(event); }
  function move(event){ if(!painting) return; event.preventDefault(); paintAt(event); }
  function end(){ painting = false; }

  canvas.addEventListener('mousedown', start);
  canvas.addEventListener('mousemove', move);
  window.addEventListener('mouseup', end);
  canvas.addEventListener('touchstart', start, {passive:false});
  canvas.addEventListener('touchmove', move, {passive:false});
  canvas.addEventListener('touchend', end);
  canvas.addEventListener('touchcancel', end);

  tools.append(palette, buttons);
  root.append(tools, canvas, preview);
  paintTools();
  draw();
  return {
    getSkin: () => skin,
    setSkin(next){ skin = validateSkin(next); paintTools(); draw(); },
    canvas, preview
  };
}
