import {ESCAPE_BUILD_ID, phaseArea} from "./escape-earth.mjs";

export const NET_STATUS={
  connecting:"connecting",
  online:"online",
  reconnecting:"reconnecting",
  solo:"solo"
};

export const PUBLIC_PATH="/api/escape-earth";

export function netStatusText(status,online=0,same=0){
  if(status===NET_STATUS.connecting)return "正在加入公共场景…";
  if(status===NET_STATUS.online)return `已联机 ${online} 人，同区域 ${same} 人。进入关卡即自动加入，不用建房间。只显示同一区域的玩家。`;
  if(status===NET_STATUS.reconnecting)return "联机断开，正在重连。单机剧情可以继续。";
  return "目前是单机。剧情不受影响。";
}

export function createEscapeNet({
  base="",
  fetchImpl=globalThis.fetch,
  getPose=()=>({}),
  onPeers=()=>{},
  onStatus=()=>{},
  interval=400
}={}){
  let status=NET_STATUS.solo;
  let session=null;
  let playerId=null;
  let peers=[];
  let online=0;
  let timer=0;
  let closed=false;
  let inflight=false;
  let fail=0;

  function report(next){
    status=next;
    onStatus({status,playerId,online,peers:peers.slice(),text:netStatusText(next,online,peers.length)});
  }

  async function request(path,body){
    const res=await fetchImpl((base||"")+PUBLIC_PATH+path,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(body||{}),
      cache:"no-store"
    });
    const data=await res.json().catch(()=>({}));
    if(!res.ok||data.ok===false)throw new Error(data.error||("http-"+res.status));
    return data;
  }

  function applyRoster(data){
    const list=Array.isArray(data.peers)?data.peers:[];
    const pose=getPose()||{};
    const area=phaseArea(pose.phase);
    peers=list.filter(p=>p&&p.id&&p.id!==playerId&&p.area===area);
    online=Number(data.online)||0;
    onPeers({peers:peers.slice(),online,area,selfId:playerId});
  }

  async function join(){
    if(closed)return;
    report(session?NET_STATUS.reconnecting:NET_STATUS.connecting);
    const pose=getPose()||{};
    const data=await request("/join",{
      build:ESCAPE_BUILD_ID,
      session,
      playerId,
      phase:pose.phase,
      x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw
    });
    session=data.session;
    playerId=data.playerId;
    fail=0;
    applyRoster(data);
    report(NET_STATUS.online);
    return data;
  }

  async function sync(){
    if(closed||!session||inflight)return;
    inflight=true;
    try{
      const pose=getPose()||{};
      const data=await request("/sync",{
        session,
        playerId,
        phase:pose.phase,
        x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw
      });
      fail=0;
      applyRoster(data);
      if(status!==NET_STATUS.online)report(NET_STATUS.online);
    }catch{
      fail+=1;
      report(NET_STATUS.reconnecting);
      if(fail>=2){
        try{await join();}catch{report(fail>=4?NET_STATUS.solo:NET_STATUS.reconnecting);}
      }
    }finally{
      inflight=false;
    }
  }

  async function start(){
    closed=false;
    try{await join();}
    catch{report(NET_STATUS.solo);}
    if(!timer)timer=setInterval(()=>{sync();},interval);
  }

  async function stop(){
    closed=true;
    if(timer){clearInterval(timer);timer=0;}
    const cur=session;
    session=null;
    peers=[];
    online=0;
    if(cur){
      try{await request("/leave",{session:cur,playerId});}catch{}
    }
    playerId=null;
    report(NET_STATUS.solo);
  }

  return {start,stop,sync,join,status:()=>status,playerId:()=>playerId,peers:()=>peers.slice(),online:()=>online};
}
