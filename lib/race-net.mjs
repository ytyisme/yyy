export function createRaceNet(options={}){
  const base = options.url || '/api/race';
  const interval = options.interval || 100;
  const onSync = options.onSync || (()=>{});
  const onStatus = options.onStatus || (()=>{});
  let session = null;
  let playerId = null;
  let timer = 0;
  let stopped = true;
  let inflight = false;

  async function post(action, body){
    const res = await fetch(base + '/' + action, {
      method:'POST',
      headers:{'content-type':'application/json'},
      body: JSON.stringify(body || {})
    });
    let data = null;
    try{ data = await res.json(); }
    catch{ data = {ok:false, error:'响应无效'}; }
    return {status: res.status, data};
  }

  async function join(body={}){
    const {status, data} = await post('join', body);
    if(!data || !data.ok){
      onStatus({ok:false, status, error: data && data.error, full: data && data.error});
      return data;
    }
    session = data.session;
    playerId = data.playerId;
    onStatus({ok:true, online:data.online, note: netNote(data)});
    onSync(data);
    return data;
  }

  function netNote(data){
    const humans = data.online || 0;
    const npcs = (data.npcs || []).length;
    if(humans <= 1) return '自动联机已加入公共比赛。现在只有你一名玩家，由 ' + npcs + ' 辆 NPC 补位，它们不是联机玩家。';
    return '自动联机已加入公共比赛。现在有 ' + humans + ' 名真实玩家，NPC ' + npcs + ' 辆补位到 ' + (data.field || 10) + ' 人。';
  }

  async function syncOnce(payload){
    if(!session || inflight) return;
    inflight = true;
    try{
      const {data} = await post('sync', {session, ...payload});
      if(data && data.ok){
        onStatus({ok:true, online:data.online, throttled:!!data.throttled, note: netNote(data)});
        onSync(data);
      }else if(data && data.status === 401){
        session = null;
        onStatus({ok:false, error: data.error, needJoin:true});
      }else if(data && !data.ok){
        onStatus({ok:false, error: data.error});
      }
    }catch(err){
      onStatus({ok:false, error:'暂时连不上联机服务', offline:true});
    }finally{
      inflight = false;
    }
  }

  function start(getPayload){
    stopped = false;
    if(timer) clearInterval(timer);
    timer = setInterval(() => {
      if(stopped) return;
      const payload = typeof getPayload === 'function' ? getPayload() : getPayload;
      syncOnce(payload || {});
    }, interval);
  }

  async function leave(){
    stopped = true;
    if(timer) clearInterval(timer);
    timer = 0;
    if(session){
      try{ await post('leave', {session}); }
      catch{ /* ignore */ }
    }
    session = null;
  }

  async function restart(){
    if(!session) return join({});
    const {data} = await post('restart', {session});
    if(data && data.ok){
      onStatus({ok:true, online:data.online, note: netNote(data)});
      onSync(data);
    }
    return data;
  }

  return {join, start, leave, restart, syncOnce, get session(){ return session; }, get playerId(){ return playerId; }};
}
