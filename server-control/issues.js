const loginPanel = document.querySelector('#login-panel');
const workPanel = document.querySelector('#work-panel');
const loginError = document.querySelector('#login-error');
const workError = document.querySelector('#work-error');
let csrf = '';
let filter = 'open';
let current = null;

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...options, headers });
  let data = {};
  try { data = await response.json(); } catch { data = {}; }
  if (response.status === 401 && path !== '/api/issues/admin/login') {
    showLogin();
    throw new Error(data.error || '请先登录问题中心');
  }
  if (!response.ok) throw new Error(data.error || '请求失败');
  if (data.csrf) csrf = data.csrf;
  return data;
}

function showLogin() {
  csrf = '';
  current = null;
  loginPanel.hidden = false;
  workPanel.hidden = true;
}

function formatTime(value) {
  try { return new Date(value * 1000).toLocaleString(); }
  catch { return ''; }
}

function stateLabel(state) {
  return {open:'待处理', answered:'已回复', resolved:'已解决'}[state] || state;
}

async function loadList() {
  workError.textContent = '';
  const data = await request('/api/issues/admin/list' + (filter ? '?state=' + encodeURIComponent(filter) : ''));
  const list = document.querySelector('#admin-list');
  list.replaceChildren();
  if (!data.issues.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = '这一栏暂时没有问题。';
    list.append(li);
    return;
  }
  for (const item of data.issues) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = item.title + ' · ' + stateLabel(item.state) + ' · ' + formatTime(item.updated_at);
    button.addEventListener('click', () => showDetail(item));
    li.append(button);
    list.append(li);
  }
}

function showDetail(item) {
  current = item;
  document.querySelector('#admin-list').hidden = true;
  const box = document.querySelector('#admin-detail');
  box.hidden = false;
  document.querySelector('#admin-title').textContent = item.title;
  document.querySelector('#admin-meta').textContent = stateLabel(item.state) + ' · ' + formatTime(item.created_at);
  const parts = [item.description];
  if (item.error_text) parts.push('错误信息：\n' + item.error_text);
  if (item.page) parts.push('页面：' + item.page);
  if (item.status_text) parts.push('状态：' + item.status_text);
  if (item.diagnostics) parts.push('诊断：' + item.diagnostics);
  document.querySelector('#admin-body').textContent = parts.join('\n\n');
  const replies = document.querySelector('#admin-replies');
  replies.replaceChildren();
  for (const reply of item.replies) {
    const p = document.createElement('p');
    p.textContent = formatTime(reply.created_at) + '\n' + reply.body;
    replies.append(p);
  }
}

document.querySelector('#admin-back').addEventListener('click', async () => {
  document.querySelector('#admin-detail').hidden = true;
  document.querySelector('#admin-list').hidden = false;
  current = null;
  await loadList();
});

document.querySelector('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  loginError.textContent = '';
  const field = document.querySelector('#password');
  try {
    await request('/api/issues/admin/login', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({password: field.value})
    });
    field.value = '';
    loginPanel.hidden = true;
    workPanel.hidden = false;
    await loadList();
  } catch (error) {
    field.value = '';
    loginError.textContent = error.message;
  }
});

document.querySelector('#logout-button').addEventListener('click', async () => {
  try { await request('/api/issues/admin/logout', {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'}); }
  catch {}
  showLogin();
});

for (const button of document.querySelectorAll('[data-filter]')) {
  button.addEventListener('click', async () => {
    filter = button.getAttribute('data-filter');
    document.querySelector('#admin-detail').hidden = true;
    document.querySelector('#admin-list').hidden = false;
    await loadList();
  });
}

document.querySelector('#reply-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!current) return;
  workError.textContent = '';
  try {
    const data = await request('/api/issues/admin/reply', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id: current.id, body: document.querySelector('#reply-body').value})
    });
    document.querySelector('#reply-body').value = '';
    showDetail(data.issue);
    await loadList();
    showDetail(data.issue);
  } catch (error) {
    workError.textContent = error.message;
  }
});

document.querySelector('#resolve-button').addEventListener('click', async () => {
  if (!current) return;
  try {
    const data = await request('/api/issues/admin/resolve', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id: current.id})
    });
    showDetail(data.issue);
  } catch (error) {
    workError.textContent = error.message;
  }
});

request('/api/issues/admin/session').then(async () => {
  loginPanel.hidden = true;
  workPanel.hidden = false;
  await loadList();
}).catch(showLogin);
