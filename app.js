'use strict';
const $ = id => document.getElementById(id);
const apiBase = window.SCOUT_API_BASE;
let token = sessionStorage.getItem('scout_session') || '';
async function request(path, options = {}) {
  if (!apiBase.startsWith('https://')) throw new Error('Кабинет ещё не подключён к серверу.');
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(apiBase + path, { ...options, headers, cache: 'no-store', credentials: 'omit' });
  if (!response.ok) {
    const error = new Error(response.status === 401
      ? (path === '/api/login' ? 'Код неверный, уже использован или срок его действия истёк.' : 'Срок входа истёк. Получите новый код в боте.')
      : (response.status === 429 ? 'Слишком много попыток. Подождите минуту и попробуйте снова.' : 'Не удалось получить данные. Попробуйте позже.'));
    error.status = response.status;
    throw error;
  }
  return response.json();
}
function item(title, details) {
  const card = document.createElement('article'); card.className = 'item';
  const h = document.createElement('h3'); h.textContent = title; card.append(h);
  for (const detail of details) { const p = document.createElement('p'); p.textContent = detail; card.append(p); }
  return card;
}
async function refresh() {
  $('error').textContent = ''; $('status').textContent = 'Загружаем исследования…';
  try {
    const data = await request('/api/studies');
    $('studies').replaceChildren();
    for (const study of data.studies) {
      const card = item(study.title || 'Исследование', [study.status || '', ...(study.author ? ['Автор: ' + study.author] : []), ...(study.note ? ['Пожелание: ' + study.note] : [])]);
      const button = document.createElement('button'); button.textContent = 'Открыть отчёт';
      button.addEventListener('click', async () => { try { const report = await request('/api/studies/' + encodeURIComponent(study.id) + '/report'); $('report-text').textContent = report.text; $('report').hidden = false; $('report').scrollIntoView(); } catch (error) { $('error').textContent = error.message; } });
      card.append(button); $('studies').append(card);
    }
    $('status').textContent = data.studies.length ? '' : 'Исследований пока нет.';
    $('users-section').hidden = !data.is_admin;
    if (data.is_admin) {
      const users = await request('/api/users'); $('users').replaceChildren();
      for (const user of users.users) $('users').append(item(user.display_name, [user.username ? '@' + user.username : '', user.enabled ? 'Доступ разрешён' : 'Ожидает решения']));
    }
  } catch (error) { $('status').textContent = ''; $('error').textContent = error.message; }
}
function view() { $('login').hidden = !!token; $('workspace').hidden = !token; $('logout').hidden = !token; if (token) refresh(); }
$('login-form').addEventListener('submit', async event => {
  event.preventDefault(); $('error').textContent = ''; $('login-help').hidden = true;
  try { const result = await request('/api/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({code: $('code').value.trim()}) });
    token = result.token; sessionStorage.setItem('scout_session', token); $('code').value = ''; view();
  } catch (error) { $('error').textContent = error.message; $('login-help').hidden = error.status !== 401; }
});
$('logout').addEventListener('click', () => { token = ''; sessionStorage.removeItem('scout_session'); view(); });
$('refresh').addEventListener('click', refresh);
$('close-report').addEventListener('click', () => { $('report').hidden = true; $('report-text').textContent = ''; });
view();
