const PREFIX = '/api/snake';

async function post(action, body){
  const res = await fetch(PREFIX + '/' + action, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    cache: 'no-store',
    body: JSON.stringify(body || {})
  });
  let data = {};
  try{ data = await res.json(); }catch{ data = {}; }
  if(!res.ok && !data.error) data.error = '连接失败';
  data.status = res.status;
  return data;
}

export function createSnakeNet(){
  let session = '';
  return {
    get session(){ return session; },
    async join(payload){
      const data = await post('join', payload);
      if(data.ok) session = data.session;
      return data;
    },
    async sync(payload){
      if(!session) throw new Error('no session');
      return post('sync', {session, ...payload});
    },
    async leave(){
      if(!session) return {ok:true};
      const data = await post('leave', {session});
      session = '';
      return data;
    }
  };
}
