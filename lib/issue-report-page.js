const PENDING_KEY = 'yyy-issue-pending';
const TOKEN_KEY = 'yyy-issue-reporter-token';

function controlOrigin() {
  const url = new URL(window.location.href);
  url.port = '8081';
  url.pathname = '';
  url.search = '';
  url.hash = '';
  return url.origin;
}

function api(path) {
  return controlOrigin() + path;
}

function token() { return localStorage.getItem(TOKEN_KEY) || ''; }
function saveToken(value) { if (value) localStorage.setItem(TOKEN_KEY, value); }

function pendingItems() {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) || '[]'); }
  catch { return []; }
}
function setPending(items) {
  localStorage.setItem(PENDING_KEY, JSON.stringify(items));
  renderPending();
}

function diagnostics() {
  return {
    page: location.pathname,
    language: document.documentElement.lang || '',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    viewport: Math.round(window.innerWidth) + 'x' + Math.round(window.innerHeight)
  };
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (token()) headers['X-Issue-Token'] = token();
  const response = await fetch(api(path), { cache: 'no-store', ...options, headers });
  let data = {};
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) throw new Error(data.error || '没有发送成功');
  if (data.reporter_token) saveToken(data.reporter_token);
  return data;
}

function renderPending() {
  const box = document.querySelector('#pending-box');
  const list = document.querySelector('#pending-list');
  const items = pendingItems();
  box.hidden = items.length === 0;
  list.replaceChildren();
  for (const item of items) {
    const li = document.createElement('li');
    li.textContent = item.title || '未发送的问题';
    list.append(li);
  }
}

async function loadMine() {
  const list = document.querySelector('#mine-list');
  const unreadCount = document.querySelector('#unread-count');
  try {
    const data = await request('/api/issues/mine');
    unreadCount.hidden = !data.unread;
    unreadCount.textContent = data.unread ? ('未读 ' + data.unread) : '';
    list.replaceChildren();
    if (!data.issues.length) {
      const li = document.createElement('li');
      li.textContent = '还没有已送达的问题。';
      list.append(li);
      return;
    }
    for (const item of data.issues) {
      const li = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = (item.unread ? '未读 · ' : '') + item.title;
      li.append(title);
      if (item.replies.length) {
        const p = document.createElement('p');
        p.textContent = '最新回复：' + item.replies[item.replies.length - 1].body;
        li.append(p);
        if (item.unread) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = '标为已读';
          button.addEventListener('click', async () => {
            await request('/api/issues/read', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id:item.id})});
            await loadMine();
          });
          li.append(button);
        }
      }
      list.append(li);
    }
  } catch {
    list.replaceChildren();
    const li = document.createElement('li');
    li.textContent = '现在无法从问题中心读取记录。如果控制服务未开启，已提交的问题会在服务恢复后才能看到。';
    list.append(li);
  }
}

document.querySelector('#endpoint-label').textContent = '将发送到：' + api('/api/issues/report');

document.querySelector('#report-form').addEventListener('submit', async event => {
  event.preventDefault();
  const message = document.querySelector('#report-message');
  const payload = {
    title: document.querySelector('#title').value,
    description: document.querySelector('#description').value,
    error_text: document.querySelector('#error-text').value,
    page: document.querySelector('#page').value,
    status_text: document.querySelector('#status-text').value,
    include_diagnostics: document.querySelector('#include-diagnostics').checked,
    diagnostics: document.querySelector('#include-diagnostics').checked ? JSON.stringify(diagnostics()) : ''
  };
  try {
    await request('/api/issues/report', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    document.querySelector('#report-form').reset();
    message.textContent = '问题已提交到问题中心。';
    await loadMine();
  } catch {
    const items = pendingItems();
    items.push({...payload, savedAt: Date.now()});
    setPending(items);
    message.textContent = '没有发送到问题中心，已先保存在这台浏览器。请不要把这当成已经上报成功。控制服务恢复后可点“重新提交”。';
  }
});

document.querySelector('#retry-pending').addEventListener('click', async () => {
  const leftover = [];
  for (const item of pendingItems()) {
    try { await request('/api/issues/report', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(item)}); }
    catch { leftover.push(item); }
  }
  setPending(leftover);
  document.querySelector('#report-message').textContent = leftover.length ? '仍有问题未能发送，已继续保存在本机。' : '未发送的问题已重新提交到问题中心。';
  await loadMine();
});

renderPending();
loadMine();
