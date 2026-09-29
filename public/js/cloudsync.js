// cloudsync.js —— 学习进度云同步（学习码方案）。
// 数据流：本机进度 + 云端进度 → 合并（每题取较新 / 日志按时间戳去重 / 任务按或）→ 推回云端。
// 同步的数据：答题记录、新手任务。明确不同步：AI 接口密钥（是密钥，不是学习进度）。
// 服务端：server.mjs 的 /api/sync（学习码即存取凭据；学习进度不敏感，无需账号）。
// 依赖注入：initCloudSync({ showToast, onSynced, mergeRemote })——由 app.js 注入，避免模块双实例。

const $ = (selector) => document.querySelector(selector);
const CODE_KEY = 'physics-space-sync-code';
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
}

async function doSync(showToastMsg) {
  const cfg = getConfig();
  if (!cfg.code) { render(); return; }
  if (syncing) return;
  syncing = true;
  render();
  try {
    // 1) 拉取云端
    const res = await fetch(`/api/sync?code=${encodeURIComponent(cfg.code)}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('云端返回 ' + res.status);
    const remoteTasks = await res.text();
    // 2) 合并（deps.mergeRemote 由 app.js 注入 = quiz.mergeRemoteProgress）
    deps.mergeRemote(remoteTasks);
    // 3) 推送合并后的完整进度
    const put = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        code: cfg.code,
        state: JSON.stringify({
          quiz: localStorage.getItem('physics-space-quiz-v1') || '{}',
          tasks: localStorage.getItem('physics-space-tasks') || '{}'
        })
      })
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
  window.addEventListener('quiz-answer', () => scheduleSync());
  render();
  // 启动即拉取合并（延迟到页面稳定后）
  setTimeout(() => doSync(false), 1200);
}
export function syncNow() { return doSync(true); }
export function openSyncPanel() { $('#syncDrawer')?.classList.add('open'); render(); }
export function closeSyncPanel() { $('#syncDrawer')?.classList.remove('open'); }
