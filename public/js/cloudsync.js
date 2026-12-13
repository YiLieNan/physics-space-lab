// cloudsync.js —— 学习进度云同步（学习码方案）。
// 数据流：本机进度 + 云端进度 → 合并（每题取较新 / 日志按时间戳去重 / 任务按或）→ 推回云端。
// 同步的数据：答题记录、新手任务。明确不同步：AI 接口密钥（是密钥，不是学习进度）。
// 服务端：server.mjs 的 /api/sync（学习码即存取凭据；学习进度不敏感，无需账号）。
// 依赖注入：initCloudSync({ showToast, onSynced, mergeRemote })——由 app.js 注入，避免模块双实例。

const $ = (selector) => document.querySelector(selector);
const CODE_KEY = 'physics-space-sync-code';
const AUTH_KEY = 'physics-space-auth';
const AUTO_KEY = 'physics-space-sync-auto';
const LAST_KEY = 'physics-space-sync-last';

let deps = { showToast: () => {}, onSynced: () => {}, mergeRemote: () => {} };
let syncTimer = 0;
let syncing = false;

function getConfig() {
  return {
    code: localStorage.getItem(CODE_KEY) || '',
    auto: localStorage.getItem(AUTO_KEY) !== '0', // 默认自动
    last: localStorage.getItem(LAST_KEY) || ''
  };
}
function getAuth() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY)) || null; } catch { return null; }
}
function setAuth(auth) {
  if (auth) localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  else localStorage.removeItem(AUTH_KEY);
}
const hasAuth = () => !!getAuth();
function genCode() {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 去掉易混淆的 I L O 0 1
  let c = '';
  const rnd = new Uint8Array(6);
  if (window.crypto?.getRandomValues) window.crypto.getRandomValues(rnd);
  else for (let i = 0; i < 6; i++) rnd[i] = Math.floor(Math.random() * 256);
  for (let i = 0; i < 6; i++) c += alphabet[rnd[i] % alphabet.length];
  return c.slice(0, 3) + '-' + c.slice(3);
}
function setLast(text) { localStorage.setItem(LAST_KEY, text); render(); }

function render() {
  const cfg = getConfig();
  const codeOut = $('#syncCode');
  if (codeOut) codeOut.textContent = cfg.code || '—— 未生成 ——';
  const auto = $('#syncAuto');
  if (auto) auto.checked = cfg.auto;
  const last = $('#syncLast');
  if (last) last.textContent = cfg.last || '从未同步';
  const btn = $('#syncNow');
  if (btn) { btn.disabled = syncing; btn.textContent = syncing ? '同步中…' : '☁ 立即同步'; }
  // 账号区：登录态 / 登录表单
  const auth = getAuth();
  const inBox = $('#acctIn'), formBox = $('#acctForm');
  if (inBox && formBox) {
    inBox.hidden = !auth;
    formBox.hidden = !!auth;
    if (auth) { const u = $('#acctUser'); if (u) u.textContent = auth.user; }
  }
}

async function doSync(showToastMsg) {
  const cfg = getConfig();
  if (!cfg.code) { render(); return; }
  if (syncing) return;
  syncing = true;
  render();
  try {
    const auth = getAuth();
    // 1) 拉取云端（账号 → 按用户名；游客 → 按学习码）
    const qs = auth ? '' : `?code=${encodeURIComponent(cfg.code)}`;
    const headers = auth ? { authorization: 'Bearer ' + auth.token } : {};
    const res = await fetch('/api/sync' + qs, { cache: 'no-store', headers });
    if (!res.ok) throw new Error('云端返回 ' + res.status);
    const remoteTasks = await res.text();
    // 2) 合并（deps.mergeRemote 由 app.js 注入 = quiz.mergeRemoteProgress）
    deps.mergeRemote(remoteTasks);
    // 3) 推送合并后的完整进度；学伴对话只有用户明确勾选「对话云同步」才上传
    const chatOn = localStorage.getItem('physics-space-ai-chat-sync') === '1';
    const chat = chatOn ? localStorage.getItem('physics-space-ai-chat') : '';
    const state = JSON.stringify({
      quiz: localStorage.getItem('physics-space-quiz-v1') || '{}',
      tasks: localStorage.getItem('physics-space-tasks') || '{}',
      notes: localStorage.getItem('physics-space-notes-v1') || '{}',
      ...(chat ? { chat } : {})
    });
    const put = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(auth ? { state } : { code: cfg.code, state })
    });
    if (!put.ok) throw new Error('上传失败 ' + put.status);
    setLast(new Date().toLocaleString('zh-CN', { hour12: false }));
    if (showToastMsg) deps.showToast('云同步完成');
    deps.onSynced();
  } catch (e) {
    setLast('同步失败：' + e.message);
    if (showToastMsg) deps.showToast('云同步失败：' + e.message, true);
  } finally {
    syncing = false;
    render();
  }
}

function scheduleSync() {
  const cfg = getConfig();
  if (!cfg.code || !cfg.auto) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => doSync(false), 3000);
}

export function initCloudSync(injected) {
  deps = { ...deps, ...injected };
  if (!localStorage.getItem(CODE_KEY)) localStorage.setItem(CODE_KEY, genCode());
  $('#syncRegen').addEventListener('click', () => {
    localStorage.setItem(CODE_KEY, genCode());
    render();
    deps.showToast('已生成新的学习码（旧码的云端进度仍在，改回旧码即可找回）');
  });
  $('#syncCopy').addEventListener('click', async () => {
    const code = localStorage.getItem(CODE_KEY) || '';
    try { await navigator.clipboard.writeText(code); deps.showToast('学习码已复制：' + code); }
    catch { deps.showToast('复制失败，请手动记录：' + code, true); }
  });
  $('#syncAuto').addEventListener('change', (e) => { localStorage.setItem(AUTO_KEY, e.target.checked ? '1' : '0'); });
  $('#syncNow').addEventListener('click', () => doSync(true));
  // 账号：登录 / 注册 / 退出
  async function authRequest(path, body) {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const text = await res.text();
    if (!res.ok) throw new Error(text || '请求失败');
    return JSON.parse(text);
  }
  const acctErr = (msg) => { const e = $('#acctErr'); if (e) { e.textContent = msg; e.hidden = false; } };
  const acctErrClear = () => { const e = $('#acctErr'); if (e) e.hidden = true; };
  const acctHint = (msg) => { const h = $('#acctHint'); if (h) { h.textContent = msg; h.hidden = false; } };
  const acctHintClear = () => { const h = $('#acctHint'); if (h) h.hidden = true; };
  // 发送按钮 60 秒冷却
  let sendLeft = 0, sendTimer = 0;
  const tickSend = () => {
    const b = $('#acctSend'); if (!b) return;
    b.disabled = sendLeft > 0;
    b.textContent = sendLeft > 0 ? `${sendLeft}s 后可重发` : '发送验证码';
    if (sendLeft > 0) { sendLeft -= 1; sendTimer = setTimeout(tickSend, 1000); }
  };
  const startSendCooldown = () => { clearTimeout(sendTimer); sendLeft = 60; tickSend(); };
  const mailOk = (s) => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(s);
  async function sendCode() {
    const name = $('#acctName')?.value.trim() || '';
    const pass = $('#acctPass')?.value || '';
    const mail = ($('#acctMail')?.value || '').trim();
    if (!/^[A-Za-z0-9_\u4e00-\u9fa5]{2,20}$/.test(name)) { acctErr('请先填写用户名（2-20 位）'); return false; }
    if (pass.length < 6) { acctErr('请先填写至少 6 位密码'); return false; }
    if (!mailOk(mail)) { acctErr('请先填写有效邮箱'); return false; }
    const out = await authRequest('/api/auth/register', { username: name, password: pass, email: mail });
    startSendCooldown();
    if (out.devCode) {
      // 本地开发模式（服务器未配置 mail.json）：验证码回显并自动填入；配置后此通道自动关闭
      const codeInput = $('#acctCode'); if (codeInput) codeInput.value = out.devCode;
      acctHint(`邮件服务未配置（本地开发模式），验证码 ${out.devCode} 已自动填入。正式部署请在服务器 data/auth/mail.json 配置 SMTP。`);
    } else {
      acctHint(`验证码已发送至 ${mail}，10 分钟内有效。填入后点「注册并登录」。`);
    }
    return true;
  }
  async function acctAction(mode) {
    const name = $('#acctName')?.value.trim() || '';
    const pass = $('#acctPass')?.value || '';
    const code = ($('#acctCode')?.value || '').trim();
    acctHintClear();
    if (mode === 'register') {
      // 两段式：没填验证码 → 先发码；填了 → 验证建号并自动登录
      if (!code) {
        try { await sendCode(); acctErrClear(); } catch (e) { acctErr(e.message); }
        return;
      }
      try {
        const out = await authRequest('/api/auth/verify', { username: name, code });
        setAuth({ user: out.user, token: out.token });
        acctErrClear(); acctHintClear();
        $('#acctMail').value = ''; $('#acctCode').value = '';
        render();
        deps.showToast(`注册成功，欢迎 ${out.user}`);
        doSync(false);
      } catch (e) { acctErr(e.message); }
      return;
    }
    if (!name || pass.length < 6) { acctErr('请填写用户名与密码'); return; }
    try {
      const out = await authRequest(`/api/auth/login`, { username: name, password: pass });
      setAuth({ user: out.user, token: out.token });
      acctErrClear(); acctHintClear(); render();
      deps.showToast(`欢迎回来，${out.user}`);
      doSync(false); // 登录后立即拉取/合并云端进度
    } catch (e) { acctErr(e.message); }
  }
  // 登录/注册分段切换：注册态显示邮箱+验证码字段，按钮与 Enter 行为跟随模式
  let acctMode = 'login';
  function setAcctMode(mode) {
    acctMode = mode;
    const isReg = mode === 'register';
    $('#acctTabLogin')?.classList.toggle('active', !isReg);
    $('#acctTabRegister')?.classList.toggle('active', isReg);
    $('#acctTabLogin')?.setAttribute('aria-pressed', String(!isReg));
    $('#acctTabRegister')?.setAttribute('aria-pressed', String(isReg));
    const reg = $('#acctRegFields'); if (reg) reg.hidden = !isReg;
    const li = $('#acctLogin'), rg = $('#acctRegister');
    if (li) li.hidden = isReg;
    if (rg) rg.hidden = !isReg;
    acctErrClear(); acctHintClear();
  }
  $('#acctTabLogin')?.addEventListener('click', () => setAcctMode('login'));
  $('#acctTabRegister')?.addEventListener('click', () => setAcctMode('register'));
  $('#acctLogin')?.addEventListener('click', () => acctAction('login'));
  $('#acctRegister')?.addEventListener('click', () => acctAction('register'));
  $('#acctSend')?.addEventListener('click', async () => {
    acctHintClear();
    try { await sendCode(); acctErrClear(); } catch (e) { acctErr(e.message); }
  });
  $('#acctCode')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') acctAction('register'); });
  $('#acctPass')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    acctAction(acctMode === 'register' ? 'register' : 'login');
  });
  $('#acctLogout')?.addEventListener('click', () => {
    const auth = getAuth();
    if (auth) fetch('/api/auth/logout', { method: 'POST', headers: { authorization: 'Bearer ' + auth.token } }).catch(() => {});
    setAuth(null);
    render();
    deps.showToast('已退出登录（本机进度保留）');
  });
  window.addEventListener('quiz-answer', () => scheduleSync());
  render();
  // 启动即拉取合并（延迟到页面稳定后）
  setTimeout(() => doSync(false), 1200);
}
export function syncNow() { return doSync(true); }
export function openSyncPanel() {
  const d = $('#syncDrawer');
  d?.classList.add('open');
  d?.setAttribute('aria-hidden', 'false');
  render();
}
export function closeSyncPanel() {
  const d = $('#syncDrawer');
  d?.classList.remove('open');
  d?.setAttribute('aria-hidden', 'true');
}
