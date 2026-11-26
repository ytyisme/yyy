import {WORLD_RADIUS, HEAD_RADIUS} from './snake-const.mjs';
import {colorAt} from './snake-skin.mjs';

export function createSnakeView(canvas){
  const ctx = canvas.getContext('2d');
  const cam = {x:0, y:0, scale:1};

  function resize(){
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || Math.max(320, window.innerHeight - 56);
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }

  function drawSnake(snake, isSelf){
    const body = snake.body || [];
    if(!body.length) return;
    for(let i=body.length-1;i>=0;i--){
      const p = body[i];
      const u = i / Math.max(1, body.length-1);
      const r = i===0 ? HEAD_RADIUS+1 : Math.max(4.2, HEAD_RADIUS-1 - (isSelf?0:0.4));
      ctx.beginPath();
      ctx.fillStyle = colorAt(snake.skin, u * 3, 0.45 + 0.2*Math.sin(i));
      ctx.arc(p.x, p.y, r, 0, Math.PI*2);
      ctx.fill();
    }
    const head = body[0];
    const ang = snake.heading || 0;
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(head.x + Math.cos(ang+0.6)*3.2, head.y + Math.sin(ang+0.6)*3.2, 1.6, 0, Math.PI*2);
    ctx.arc(head.x + Math.cos(ang-0.6)*3.2, head.y + Math.sin(ang-0.6)*3.2, 1.6, 0, Math.PI*2);
    ctx.fill();
    if(snake.name){
      ctx.fillStyle = isSelf ? '#fff4c4' : '#d7efe4';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(snake.kind === 'npc' ? ('电脑蛇 · ' + snake.name) : snake.name, head.x, head.y - 16);
    }
  }

  function render(snap){
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const you = snap.you;
    if(you){ cam.x = you.x; cam.y = you.y; }
    const scale = Math.max(0.55, Math.min(1.15, 520 / Math.max(h, 400)));
    cam.scale = scale;
    ctx.save();
    ctx.setTransform((window.devicePixelRatio||1),0,0,(window.devicePixelRatio||1),0,0);
    ctx.clearRect(0,0,w,h);
    const bg = ctx.createRadialGradient(w/2,h/2,20,w/2,h/2,Math.max(w,h)*0.7);
    bg.addColorStop(0,'#163528');
    bg.addColorStop(1,'#0a1611');
    ctx.fillStyle = bg;
    ctx.fillRect(0,0,w,h);
    ctx.translate(w/2, h/2);
    ctx.scale(scale, scale);
    ctx.translate(-cam.x, -cam.y);

    ctx.beginPath();
    ctx.arc(0,0,WORLD_RADIUS,0,Math.PI*2);
    ctx.fillStyle = '#10251c';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#3fa56d';
    ctx.stroke();

    // faint grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for(let g=-WORLD_RADIUS; g<=WORLD_RADIUS; g+=80){
      ctx.beginPath(); ctx.moveTo(g, -WORLD_RADIUS); ctx.lineTo(g, WORLD_RADIUS); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-WORLD_RADIUS, g); ctx.lineTo(WORLD_RADIUS, g); ctx.stroke();
    }

    for(const bean of snap.beans || []){
      ctx.beginPath();
      ctx.fillStyle = bean.v>1 ? '#ffe27a' : '#7dffb5';
      ctx.arc(bean.x, bean.y, bean.v>1 ? 6.2 : 3.6, 0, Math.PI*2);
      ctx.fill();
    }
    for(const peer of snap.peers || []){
      if(peer.alive) drawSnake(peer, false);
    }
    if(you && you.alive) drawSnake(you, true);
    ctx.restore();
  }

  resize();
  return {render, resize, cam};
}
