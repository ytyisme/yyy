const PENDING_KEY = 'yyy-issue-pending';
const TOKEN_KEY = 'yyy-issue-reporter-token';
const form = document.querySelector('#report-form');
const message = document.querySelector('#report-message');
const pendingBox = document.querySelector('#pending-box');
const pendingList = document.querySelector('#pending-list');
const mineList = document.querySelector('#mine-list');
const detail = document.querySelector('#issue-detail');
const noticeBanner = document.querySelector('#notice-banner');
const unreadCount = document.querySelector('#unread-count');
const diagnosticsPreview = document.querySelector('#diagnostics-preview');

function token() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

function saveToken(value) {
  if (value) localStorage.setItem(TOKEN_KEY, value);
}

function diagnostics() {
  return {
    gamePortReachableGuess: 'unknown',
    page: location.pathname,
    language: document.documentElement.lang || '',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    viewport: Math.round(window.innerWidth) + 'x' + Math.round(window.innerHeight)
  };
}

diagnosticsPreview.textContent = '将提交：当前页面路径、时区、窗口大小。不会读取服务器日志、配置或密钥。预览：' + JSON.stringify(diagnostics());

function pendingItems() {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) || '[]'); }
  catch { return []; }
}

function setPending(items) {
  localStorage.setItem(PENDING_KEY, JSON.stringify(items));
  renderPending();
}

function renderPending() {
  const items = pendingItems();
  pendingBox.hidden = items.length === 0;
  pendingList.replaceChildren();
  for (const item of items) {
    const li = document.createElement('li');
    const title = document.createElement('h2');
    title.textContent = item.title || '未发送的问题';
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = item.description || '';
    li.append(title, p);
    pendingList.append(li);
  }
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (token()) headers['X-Issue-Token'] = token();
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...options, headers });
  let data = {};
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) throw new Error(data.error || '提交没有成功');
  if (data.reporter_token) saveToken(data.reporter_token);
  return data;
}

function formatTime(value) {
  try { return new Date(value * 1000).toLocaleString(); }
  catch { return ''; }
}

function stateLabel(state) {
  return {open:'待处理', answered:'已回复', resolved:'已解决'}[state] || state;
}

async function loadMine(showId) {
  try {
    const data = await request('/api/issues/mine');
    const unread = data.unread || 0;
    noticeBanner.hidden = unread === 0;
    unreadCount.hidden = unread === 0;
    unreadCount.textContent = unread ? String(unread) : '';
    mineList.replaceChildren();
    if (!data.issues.length) {
      const empty = document.createElement('li');
      empty.className = 'muted';
      empty.textContent = '还没有已送达的问题。';
      mineList.append(empty);
    }
    for (const item of data.issues) {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = (item.unread ? '未读 · ' : '') + item.title + ' · ' + stateLabel(item.state);
      button.addEventListener('click', () => showDetail(item));
      li.append(button);
      mineList.append(li);
    }
    if (showId) {
      const found = data.issues.find(item => item.id === showId);
      if (found) showDetail(found);
    }
  } catch (error) {
    mineList.replaceChildren();
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = '暂时无法读取已提交的问题。';
    mineList.append(li);
  }
}

function showDetail(item) {
  detail.hidden = false;
  mineList.hidden = true;
  document.querySelector('#detail-title').textContent = item.title;
  document.querySelector('#detail-meta').textContent = stateLabel(item.state) + ' · ' + formatTime(item.created_at);
  const body = document.querySelector('#detail-body');
  body.textContent = item.description + (item.error_text ? '\n\n错误信息：\n' + item.error_text : '');
  const replies = document.querySelector('#detail-replies');
  replies.replaceChildren();
  if (!item.replies.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = '管理员还没有回复。';
    replies.append(p);
  } else {
    const heading = document.createElement('h2');
    heading.textContent = '回复与解决方法';
    replies.append(heading);
    for (const reply of item.replies) {
      const p = document.createElement('p');
      p.textContent = formatTime(reply.created_at) + '\n' + reply.body;
      replies.append(p);
    }
  }
  const mark = document.querySelector('#mark-read');
  mark.hidden = !item.unread;
  mark.onclick = async () => {
    try {
      await request('/api/issues/read', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id: item.id}) });
      await loadMine(item.id);
    } catch (error) {
      message.textContent = error.message;
    }
  };
}

document.querySelector('#back-to-list').addEventListener('click', () => {
  detail.hidden = true;
  mineList.hidden = false;
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  message.textContent = '';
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
    const data = await request('/api/issues/report', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(payload)
    });
    form.reset();
    message.className = 'description';
    message.textContent = '问题已提交到问题中心。';
    await loadMine(data.id);
  } catch (error) {
    const items = pendingItems();
    items.push({...payload, savedAt: Date.now()});
    setPending(items);
    message.className = 'error local-warning';
    message.textContent = '没有发送到问题中心，已先保存在这台浏览器。控制服务恢复后请再点“重新提交”。不要把这当成已经上报成功。';
  }
});

document.querySelector('#retry-pending').addEventListener('click', async () => {
  const leftover = [];
  for (const item of pendingItems()) {
    try {
      await request('/api/issues/report', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify(item)
      });
    } catch {
      leftover.push(item);
    }
  }
  setPending(leftover);
  message.className = leftover.length ? 'error local-warning' : 'description';
  message.textContent = leftover.length ? '仍有问题未能发送，已继续保存在本机。' : '未发送的问题已重新提交到问题中心。';
  await loadMine();
});

renderPending();
loadMine();
