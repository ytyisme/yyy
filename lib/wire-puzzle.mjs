export const WIRE_BUILD_ID='wire-20261115k';
export const WIRE_EVENT_DEDUP_MS=400;

export const WIRES=[
  {id:'wire-red',color:'red',label:'黑'},
  {id:'wire-yellow',color:'yellow',label:'紫'},
  {id:'wire-green',color:'green',label:'蓝'}
];

export const PORTS=[
  {id:'port-hei',label:'黑',color:'black'},
  {id:'port-zi',label:'紫',color:'purple'},
  {id:'port-lan',label:'蓝',color:'blue'}
];

// Ports are deliberately not lined up with the hanging wires,
// so a left-to-right or top-to-bottom glance is not the answer.
export const PORT_ORDER=['port-lan','port-hei','port-zi'];

// Cartoon nuke bounds only. Not a real weapon or circuit schematic.
export const NUKE=Object.freeze({
  x:0,
  y:0.18,
  z:-0.02,
  radius:0.36,
  bodyLength:0.72,
  noseLength:0.28,
  finLength:0.22,
  finSpan:0.2
});

export const LAYOUT={
  nuke:NUKE,
  box:{
    x:NUKE.x,
    y:NUKE.y,
    z:NUKE.z,
    width:NUKE.radius*2,
    height:NUKE.radius*2,
    depth:NUKE.bodyLength+NUKE.noseLength+NUKE.finLength
  },
  wires:{
    'wire-red':{start:{x:-0.48,y:0.52,z:0.12},tip:{x:-1.22,y:0.62,z:0.42},radius:0.16},
    'wire-yellow':{start:{x:-0.48,y:0.28,z:0.02},tip:{x:-1.28,y:0.22,z:-0.08},radius:0.16},
    'wire-green':{start:{x:-0.48,y:0.06,z:0.16},tip:{x:-1.18,y:-0.12,z:0.38},radius:0.16}
  },
  ports:{
    'port-lan':{x:0.92,y:0.68,z:0.22,radius:0.2},
    'port-hei':{x:1.12,y:0.32,z:-0.18,radius:0.2},
    'port-zi':{x:0.86,y:-0.02,z:0.28,radius:0.2}
  }
};


export function nukeExtentPoints(layout=LAYOUT){
  const n=layout.nuke;
  const front=n.z+n.bodyLength/2+n.noseLength;
  const back=n.z-n.bodyLength/2-n.finLength;
  const midFin=back+n.finLength*0.35;
  const finR=n.radius+n.finSpan;
  const diag=Math.SQRT1_2;
  return {
    'nuke-center':[n.x,n.y,n.z],
    'nuke-nose':[n.x,n.y,front],
    'nuke-tail':[n.x,n.y,back],
    'nuke-top':[n.x,n.y+n.radius,n.z],
    'nuke-bottom':[n.x,n.y-n.radius,n.z],
    'nuke-left':[n.x-n.radius,n.y,n.z],
    'nuke-right':[n.x+n.radius,n.y,n.z],
    'nuke-fin-ne':[n.x+finR*diag,n.y+finR*diag,midFin],
    'nuke-fin-nw':[n.x-finR*diag,n.y+finR*diag,midFin],
    'nuke-fin-se':[n.x+finR*diag,n.y-finR*diag,midFin],
    'nuke-fin-sw':[n.x-finR*diag,n.y-finR*diag,midFin]
  };
}

export function isInsideNukeBody(point,layout=LAYOUT){
  const n=layout.nuke;
  const radial=Math.hypot(point.x-n.x,point.y-n.y);
  const bodyFront=n.z+n.bodyLength/2;
  const bodyBack=n.z-n.bodyLength/2;
  if(point.z>=bodyBack&&point.z<=bodyFront)return radial<=n.radius+1e-9;
  const noseTip=bodyFront+n.noseLength;
  if(point.z>bodyFront&&point.z<=noseTip){
    const t=(noseTip-point.z)/n.noseLength;
    return radial<=n.radius*t+1e-9;
  }
  return false;
}

export const HINT_PLAYING='按住线头，拖到写着相同字的接口后再松开。不要只看线的颜色。放到空处会弹回，不算接错。';

export function wireById(id){
  return WIRES.find(item=>item.id===id)||null;
}

export function portById(id){
  return PORTS.find(item=>item.id===id)||null;
}

export function isCorrectPair(wireId,portId){
  const wire=wireById(wireId);
  const port=portById(portId);
  return !!(wire&&port&&wire.label===port.label);
}

export function hitSphere(point,target,radius){
  const dx=point.x-target.x;
  const dy=(point.y??target.y)-target.y;
  const dz=point.z-target.z;
  const r=radius==null?target.radius:radius;
  return dx*dx+dy*dy+dz*dz<=r*r;
}

export function pickFromPoint(point,state){
  if(!point||!state||state.status!=='playing')return null;
  for(const [id,spot] of Object.entries(LAYOUT.ports)){
    if(hitSphere(point,spot))return {type:'port',id};
  }
  for(const [id,spot] of Object.entries(LAYOUT.wires)){
    if(state.connections[id])continue;
    if(hitSphere(point,spot.tip,spot.radius))return {type:'wire',id};
  }
  return null;
}

export function dockActions(state){
  return [{id:'restart',action:'restart',label:'重开',enabled:true}];
}

function emptyState(){
  return {
    status:'playing',
    connections:{},
    selectedWire:null,
    draggingWire:null,
    explodeCount:0,
    lastResult:null,
    hint:HINT_PLAYING,
    finished:false
  };
}

export function createWireGame(){
  let state=emptyState();

  function snapshot(){
    const connected=Object.keys(state.connections).length;
    return {
      ...state,
      connections:{...state.connections},
      connectedCount:connected,
      total:WIRES.length,
      won:state.status==='won',
      exploded:state.status==='exploded',
      actions:dockActions(state)
    };
  }

  function fail(reason,hint,extra={}){
    if(hint)state.hint=hint;
    return {ok:false,reason,state:snapshot(),...extra};
  }

  function selectWire(wireId){
    if(state.status!=='playing')return fail('locked',state.status==='won'?'已经全部接好了。':'已经接错，请先重开。');
    const wire=wireById(wireId);
    if(!wire)return fail('missing-wire','没有这根线。');
    if(state.connections[wireId])return fail('already-connected','这根线已经接好了。');
    state.selectedWire=wireId;
    state.hint=`请按住写着「${wire.label}」的线头，拖到相同字的接口后再松开。只点一下不能接上。`;
    return {ok:true,selected:wireId,state:snapshot()};
  }

  function cancel(){
    state.selectedWire=null;
    if(state.status==='playing')state.hint=HINT_PLAYING;
    return {ok:true,state:snapshot()};
  }

  function connect(wireId,portId){
    if(state.status==='won')return fail('locked','三根线都已经接对，不会再爆炸。');
    if(state.status==='exploded')return fail('locked','已经接错，请先重开。',{exploded:true,explodeCount:state.explodeCount});
    if(!wireId)return fail('no-wire','请按住线头，拖到接口后再松开。');
    if(!portId){
      state.selectedWire=wireId;
      state.draggingWire=null;
      state.selectedWire=null;
      state.hint='放到空处会弹回，不算接错。请按住线头拖到接口后再松开。';
      return fail('empty-drop',state.hint);
    }
    const wire=wireById(wireId);
    const port=portById(portId);
    if(!wire||!port)return fail('missing','找不到这根线或这个接口。');
    if(state.connections[wireId])return fail('already-connected','这根线已经接好了。');
    if(Object.values(state.connections).includes(portId)){
      state.selectedWire=wireId;
      return fail('port-occupied','这个接口已经接上线了，请换一个。');
    }
    if(isCorrectPair(wireId,portId)){
      state.connections[wireId]=portId;
      state.selectedWire=null;
      state.lastResult={ok:true,wireId,portId,label:wire.label};
      const done=Object.keys(state.connections).length===WIRES.length;
      if(done){
        state.status='won';
        state.finished=true;
        state.hint='三根线都按上面的字接对了。这一关没有额外奖励。';
        return {ok:true,correct:true,won:true,state:snapshot()};
      }
      state.hint=`「${wire.label}」接对了。还剩 ${WIRES.length-Object.keys(state.connections).length} 根。`;
      return {ok:true,correct:true,won:false,state:snapshot()};
    }
    state.status='exploded';
    state.finished=true;
    state.selectedWire=null;
    state.explodeCount+=1;
    state.lastResult={ok:false,wireId,portId,wireLabel:wire.label,portLabel:port.label};
    state.hint=`接错了：这根线上写的是「${wire.label}」，接口上写的是「${port.label}」。请重开后再试。`;
    return {ok:false,reason:'wrong-connection',exploded:true,explodeOnce:state.explodeCount===1,explodeCount:state.explodeCount,state:snapshot()};
  }

  function handlePick(target){
    if(!target)return fail('need-drag',HINT_PLAYING);
    if(target.type==='wire')return beginDrag(target.id);
    if(target.type==='port')return fail('need-drag','只点接口不能接线。请按住线头，拖到接口后再松开。');
    return fail('unknown-target');
  }

  function beginDrag(wireId){
    if(state.status!=='playing')return fail('locked',state.status==='won'?'已经全部接好了。':'已经接错，请先重开。');
    const wire=wireById(wireId);
    if(!wire)return fail('missing-wire','没有这根线。');
    if(state.connections[wireId])return fail('already-connected','这根线已经接好了。');
    state.draggingWire=wireId;
    state.selectedWire=wireId;
    state.hint=`正在拖动写着「${wire.label}」的线，把它拖到相同字的接口后松开。`;
    return {ok:true,dragging:wireId,state:snapshot()};
  }

  function releaseDrag(wireId,portId=null){
    if(state.status!=='playing'){
      state.draggingWire=null;
      return fail('locked',state.status==='won'?'已经全部接好了。':'已经接错，请先重开。');
    }
    if(!wireId)return fail('no-wire',HINT_PLAYING);
    if(state.connections[wireId]){
      state.draggingWire=null;
      return fail('already-connected','这根线已经接好了。');
    }
    state.draggingWire=null;
    if(!portId)return connect(wireId,null);
    return connect(wireId,portId);
  }

  function dropAt(wireId,point){
    // Kept for tests of empty space. A connection is only made when
    // releaseDrag receives a port id from a real pointer ray hit.
    if(state.status!=='playing')return fail('locked');
    if(!wireId)return fail('no-wire');
    if(state.connections[wireId])return fail('already-connected','这根线已经接好了。');
    state.draggingWire=null;
    return connect(wireId,null);
  }

  function reset(){
    state=emptyState();
    return snapshot();
  }

  function interact(action,payload={}){
    if(action==='restart')return {ok:true,state:reset()};
    if(action==='select-wire'||action==='choose-port'||action==='cancel'){
      return fail('need-drag','请按住线头拖到接口后再松开。不能用按钮或点两下代替接线。');
    }
    if(action==='begin-drag')return beginDrag(payload.wireId||payload.id);
    if(action==='release-drag')return releaseDrag(payload.wireId||payload.id,payload.portId||null);
    if(action==='connect')return connect(payload.wireId,payload.portId);
    if(action==='drop')return dropAt(payload.wireId,payload.point);
    if(action==='pick')return handlePick(payload.target);
    return fail('unknown-action');
  }

  return {
    snapshot,
    reset,
    selectWire,
    cancel,
    beginDrag,
    releaseDrag,
    connect,
    handlePick,
    dropAt,
    interact
  };
}

export function createManualWireDrag(game,hooks={}){
  let session=null;
  function down({pointerId,hit}={}){
    const state=game.snapshot();
    if(state.status!=='playing')return {ok:false,reason:'locked',state};
    if(!hit||hit.type!=='wire')return {ok:false,reason:'miss',state};
    const started=game.beginDrag(hit.id);
    if(!started.ok)return started;
    session={pointerId,wireId:hit.id};
    hooks.onStart?.(hit.id);
    return {ok:true,dragging:hit.id,state:started.state};
  }
  function move({pointerId,point,portHit}={}){
    if(!session||session.pointerId!==pointerId)return {ok:false,reason:'no-drag'};
    hooks.onMove?.(session.wireId,point,portHit?.type==='port'?portHit.id:null);
    return {ok:true,wireId:session.wireId,hoverPort:portHit?.type==='port'?portHit.id:null};
  }
  function up({pointerId,portHit}={}){
    if(!session||session.pointerId!==pointerId)return {ok:false,reason:'no-drag',state:game.snapshot()};
    const wireId=session.wireId;
    session=null;
    hooks.onEnd?.(wireId);
    const portId=portHit&&portHit.type==='port'?portHit.id:null;
    return game.releaseDrag(wireId,portId);
  }
  function cancel({pointerId}={}){
    if(!session||(pointerId!=null&&session.pointerId!==pointerId))return {ok:false,reason:'no-drag',state:game.snapshot()};
    const wireId=session.wireId;
    session=null;
    hooks.onEnd?.(wireId);
    return game.releaseDrag(wireId,null);
  }
  return {down,move,up,cancel,current:()=>session};
}
