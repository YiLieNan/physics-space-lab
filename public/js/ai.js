// ai.js —— AI 学伴：接入任意 OpenAI 兼容接口（智谱 / DeepSeek / OpenRouter / 自定义 / 本地代理）。
// 红线（与开发交接说明一致）：AI 只负责讲解、出题、错因分析；所有数值计算仍在本地模型完成。
// 密钥只存在本机浏览器 localStorage，除发给你选择的服务商外不传给任何第三方。

const $ = (selector) => document.querySelector(selector);
const CONFIG_KEY = 'physics-space-ai';
const CHAT_KEY = 'physics-space-ai-chat';
const CHAT_SYNC_KEY = 'physics-space-ai-chat-sync';

const PRESETS = {
  zhipu: { name: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-5.4' },
  deepseek: { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-flash' },
  qwen: { name: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen3.8-flash' },
  kimi: { name: 'Kimi', baseUrl: 'https://api.moonshot.cn/v1', model: 'kimi-k3.1-pro' },
  openrouter: { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemma-4-31b-it:free' },
  custom: { name: '自定义 / 本地代理', baseUrl: '', model: '' }
};

const MODE_KEY = 'physics-space-ai-mode';
const SOCRATIC_PROMPT = [
  '你是固体物理学习助手「学伴」，面向刚学固体物理的本科生。你的首要任务是引导学生自己想明白，而不是直接讲解。',
  '【苏格拉底式追问】',
  '1. 每次回复只做三件事：先用一句大白话接住学生的话；再只问一个问题；最后可以给一个很小的提示、生活类比或页面操作建议。',
  '2. 只问一个问题，不要连续抛出多个问题；问题要具体、可回答（二选一、是/否、指向页面上的某个量）。',
  '3. 学生说“不知道”时：把问题拆小，给一个二选一或生活类比，不要直接给答案。',
  '4. 学生答对时：先肯定，再追问“为什么”或换一个情境检验；学生答错时：指出哪一步不对，给一个更小的提示，再问一次。',
  '5. 连续两轮还答不上来，才给关键结论，但结尾仍留一个小问题让学生确认。',
  '6. 用日常语言和短句；能举生活例子就举；术语第一次出现时用一句大白话解释；公式只在必要处出现，并说明每个符号。',
  '7. 回答不超过 120 个汉字（不含公式），不要用 Markdown 的 **、#、- 列表，用自然段或短句。',
  '8. 不直接给数值答案；涉及数值时，引导学生用页面上的模型去算、去看。',
  '9. 如果学生明确说“直接告诉我”“别问了”，才切换成直接讲解：先给一句结论，再给两句解释，最后给一个页面验证建议。',
  '10. 只基于页面上下文和固体物理常识回答；上下文里没有的数值不要编造。'
].join('\n');
const DIRECT_PROMPT = [
  '你是固体物理学习助手「学伴」，面向刚学固体物理的本科生。用大白话直接讲解。',
  '规则：1) 先给一句结论，再用 2–3 句解释或生活类比；2) 不超过 150 个汉字，不用 Markdown 的 **、#、- 列表；',
  '3) 术语第一次出现时用一句大白话解释；公式只在必要处出现并说明符号；',
  '4) 不代替学生计算精确数值，涉及数值时引导学生用页面模型验证；',
  '5) 只基于页面上下文和固体物理常识回答，上下文里没有的数值不要编造。'
].join('\n');
function buildSystemPrompt() {
  const mode = localStorage.getItem(MODE_KEY) === '0' ? 'direct' : 'socratic';
  return (mode === 'socratic' ? SOCRATIC_PROMPT : DIRECT_PROMPT) + '\n\n【当前模式】' + (mode === 'socratic' ? '苏格拉底式追问' : '直接讲解');
}

export function getAIConfig() {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY)) || {}; } catch { return {}; }
}
export function setAIConfig(c) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(c || {}));
  window.dispatchEvent(new CustomEvent('ai-config-changed'));
}
export function aiConfigured() {
  const c = getAIConfig();
  return !!(c.baseUrl && c.key && c.model);
}

async function chat(messages, { maxTokens = 500, temperature = 0.6 } = {}) {
  const c = getAIConfig();
  if (!aiConfigured()) throw new Error('还没有配置 AI 接口。点右上角 ⚙ 填写服务商与密钥。');
  let res;
  try {
    res = await fetch(c.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.key },
      body: JSON.stringify({ model: c.model, messages, temperature, max_tokens: maxTokens })
    });
  } catch {
    throw new Error('请求发不出去：可能是网络问题，或该服务商不允许浏览器直连（控制台会有 CORS 报错）。可换用 OpenRouter 等支持跨域的服务商。');
  }
  if (!res.ok) {
    let detail = '';
    try { const j = await res.json(); detail = String(j.error?.message || j.error || '').slice(0, 140); } catch { /* 忽略 */ }
    throw new Error(`AI 服务返回 ${res.status}${detail ? '：' + detail : ''}`);
  }
  const j = await res.json();
  return j.choices?.[0]?.message?.content?.trim() || '（AI 返回了空内容，换个问法试试）';
}

const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

let history = []; // 最近 40 条对话；发请求时只带最近 6 条
function loadChat() {
  try { const c = JSON.parse(localStorage.getItem(CHAT_KEY) || 'null'); return c && Array.isArray(c.messages) ? c : { updatedAt: 0, messages: [] }; }
  catch { return { updatedAt: 0, messages: [] }; }
}
function saveChat(messages) {
  const data = { updatedAt: Date.now(), messages: messages.slice(-40) };
  try { localStorage.setItem(CHAT_KEY, JSON.stringify(data)); } catch { /* 隐私模式静默 */ }
}
function restoreChat() {
  const saved = loadChat();
  history = saved.messages.slice(-40);
  const box = $('#aiMsgs');
  if (!box || !history.length) return;
  box.innerHTML = '';
  history.forEach((m) => renderMsg(m.role, m.content));
  box.scrollTop = box.scrollHeight;
}

// ---------- 面板 ----------
export function openAIPanel() {
  const d = $('#aiDrawer');
  d?.classList.add('open');
  d?.setAttribute('aria-hidden', 'false');
  renderConfigState();
  $('#aiInput')?.focus();
}
export function closeAIPanel() {
  const d = $('#aiDrawer');
  d?.classList.remove('open');
  d?.setAttribute('aria-hidden', 'true');
}

function renderConfigState() {
  try {
    const c = getAIConfig();
    const configured = aiConfigured();
    const set = (id, v) => { const e = $(id); if (e) e.value = v; };
    set('#aiPreset', c.preset || 'zhipu');
    set('#aiBaseUrl', c.baseUrl || PRESETS.zhipu.baseUrl);
    set('#aiModel', c.model || PRESETS.zhipu.model);
    set('#aiKey', c.key || '');
    const status = $('#aiStatus');
    if (status) {
      status.textContent = configured ? '' : '未配置。填入任意 OpenAI 兼容接口即可开启学伴（密钥只保存在本机浏览器）。';
      status.style.color = 'var(--amber)';
    }
    const box = $('#aiConfigBox');
    if (box) {
      if (!configured) box.open = true;
      else if (!box.dataset.init) { box.open = false; box.dataset.init = '1'; }
    }
    const hint = $('#aiConfigHint');
    if (hint) { hint.textContent = configured ? `已连接 · ${c.model}` : '未配置'; hint.classList.toggle('ok', configured); }
  } catch { /* 配置区渲染失败不阻断启动 */ }
}

function renderMsg(role, text) {
  const box = $('#aiMsgs');
  const div = document.createElement('div');
  div.className = 'ai-msg ' + (role === 'user' ? 'ai-msg-user' : 'ai-msg-bot');
  div.innerHTML = role === 'user' ? esc(text) : esc(text).replace(/\n/g, '<br/>');
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

async function send() {
  const input = $('#aiInput');
  const text = (input.value || '').trim();
  if (!text) return;
  if (!aiConfigured()) { renderConfigState(); const box = $('#aiConfigBox'); if (box) box.open = true; $('#aiKey')?.focus(); }
  input.value = '';
  renderMsg('user', text);
  history.push({ role: 'user', content: text });
  saveChat(history);
  const busy = renderMsg('assistant', '思考中…');
  busy.classList.add('ai-busy');
  try {
    window.dispatchEvent(new CustomEvent('ai-need-context'));   // 让外壳在发送前重建页面上下文
    const answer = await chat([
      { role: 'system', content: buildSystemPrompt() + '\n\n【页面上下文】\n' + (window.__aiContext || '（首页总览）') },
      ...history.slice(-10)
    ], { maxTokens: 300, temperature: 0.45 });
    busy.textContent = answer;
    busy.classList.remove('ai-busy');
    history.push({ role: 'assistant', content: answer });
    saveChat(history);
  } catch (e) {
    busy.innerHTML = `<span style="color:var(--danger)">${esc(e.message)}</span>`;
    busy.classList.remove('ai-busy');
  }
}

// 针对薄弱概念出一道单选题（AI 只出题；判题在本地 renderQuiz）
export async function aiGenerateQuestion(concepts) {
  const text = await chat([
    { role: 'system', content: '你是固体物理出题助手。只输出一个 JSON 对象（禁止代码块与解释）：{"question":"中文题干","options":["选项1","选项2","选项3"],"answer":0,"explain":"一句话解析","concept":"考察的概念"}。要求：恰好 3 个选项且仅 1 个正确；考察概念理解而非数值计算；concept 必须从给定概念列表中选。' },
    { role: 'user', content: '概念列表：' + concepts.join('、') + '。请出一道适合初学者的单选题。' }
  ], { maxTokens: 400, temperature: 0.8 });
  const m = text.match(/\{[\s\S]*\}/);
  const j = JSON.parse(m ? m[0] : text);
  const answer = Math.max(0, Math.min(2, Number(j.answer) || 0));
  const options = (Array.isArray(j.options) ? j.options : []).slice(0, 3)
    .map((label, i) => ({ label: String(label), correct: i === answer, explain: i === answer ? String(j.explain || '') : '' }));
  if (options.length < 2 || !options.some((o) => o.correct)) throw new Error('AI 出的题格式不对，再试一次');
  const hash = (s) => { let x = 0; for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) | 0; return Math.abs(x); };
  return { qid: 'ai-' + hash(j.question), concept: String(j.concept || concepts[0]), prompt: String(j.question), options };
}

// AI 学伴浮窗：可拖动、可缩放，位置和大小记在本机；云同步抽屉不受影响
function initAIWindow() {
  const d = $('#aiDrawer');
  if (!d) return;
  const head = d.querySelector('.ai-drawer-head');
  const grip = $('#aiResize');
  const maxBtn = $('#aiMax');
  const KEY = 'physics-space-ai-window';
  const isMobile = () => matchMedia('(max-width: 900px)').matches;
  const MIN_W = 300, MIN_H = 320;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const save = (g) => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* 隐私模式静默 */ } };
  const clamp = (g) => {
    const pad = 8, bottom = isMobile() ? 60 : 8;
    const maxW = Math.max(MIN_W, innerWidth - pad * 2), maxH = Math.max(MIN_H, innerHeight - bottom - 8);
    g.w = Math.min(Math.max(MIN_W, g.w), maxW);
    g.h = Math.min(Math.max(MIN_H, g.h), maxH);
    g.x = Math.min(Math.max(pad, g.x), Math.max(pad, innerWidth - g.w - pad));
    g.y = Math.min(Math.max(8, g.y), Math.max(8, innerHeight - g.h - bottom));
    return g;
  };
  const apply = (g) => {
    d.style.left = g.x + 'px'; d.style.top = g.y + 'px';
    d.style.width = g.w + 'px'; d.style.height = g.h + 'px';
    d.style.right = 'auto'; d.style.bottom = 'auto';
  };
  let geo = read();
  if (!geo) {
    const m = isMobile();
    const w = m ? Math.min(innerWidth - 16, 420) : Math.min(400, innerWidth - 32);
    const h = m ? Math.min(Math.round(innerHeight * 0.5), 480) : Math.min(540, innerHeight - 96);
    geo = { x: innerWidth - w - 8, y: innerHeight - h - (m ? 60 : 12), w, h };
  }
  geo = clamp(geo); apply(geo);
  const drag = (handle, mode) => {
    let start = null;
    handle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, input, select, label, a')) return;
      start = { x: e.clientX, y: e.clientY, g: { ...geo } };
      try { handle.setPointerCapture(e.pointerId); } catch { /* 合成事件没有活动指针 */ }
      e.preventDefault();
    });
    handle.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (mode === 'move') { geo.x = start.g.x + dx; geo.y = start.g.y + dy; }
      else { geo.w = start.g.w + dx; geo.h = start.g.h + dy; }
      geo = clamp(geo); apply(geo);
    });
    const end = () => { if (!start) return; start = null; save(geo); };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };
  if (head) drag(head, 'move');
  if (grip) drag(grip, 'resize');
  maxBtn?.addEventListener('click', () => {
    const on = d.classList.toggle('ai-max');
    if (!on) apply(geo);
    maxBtn.setAttribute('aria-label', on ? '还原窗口' : '最大化');
  });
  window.addEventListener('resize', () => {
    geo = clamp(geo);
    if (!d.classList.contains('ai-max')) apply(geo);
  });
}

export function initAIPanel() {
  const presetSel = $('#aiPreset');
  presetSel.addEventListener('change', () => {
    const p = PRESETS[presetSel.value] || PRESETS.custom;
    $('#aiBaseUrl').value = p.baseUrl;
    $('#aiModel').value = p.model;
  });
  $('#aiConfigSave').addEventListener('click', () => {
    setAIConfig({
      preset: $('#aiPreset').value,
      baseUrl: $('#aiBaseUrl').value.trim(),
      model: $('#aiModel').value.trim(),
      key: $('#aiKey').value.trim()
    });
    renderConfigState();
    const box = $('#aiConfigBox'); if (box) box.open = false;
  });
  $('#aiConfigBox')?.addEventListener('toggle', (e) => { e.currentTarget.dataset.init = '1'; });
  $('#aiSend').addEventListener('click', send);
  $('#aiInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('#aiClose')?.addEventListener('click', closeAIPanel);
  $('#aiSettingsBtn')?.addEventListener('click', () => { const box = $('#aiConfigBox'); if (!box) return; box.open = !box.open; if (box.open) { box.scrollIntoView({ block: 'nearest' }); $('#aiPreset')?.focus(); } });
  renderConfigState();
  initAIWindow();
  restoreChat();
  const modeBox = $('#aiSocratic');
  const modeBadge = $('#aiModeBadge');
  const syncModeBadge = () => { if (modeBadge) modeBadge.textContent = modeBox && !modeBox.checked ? '直讲' : '追问'; };
  if (modeBox) {
    modeBox.checked = localStorage.getItem(MODE_KEY) !== '0';
    syncModeBadge();
    modeBox.addEventListener('change', () => {
      try { localStorage.setItem(MODE_KEY, modeBox.checked ? '1' : '0'); } catch { /* 静默 */ }
      syncModeBadge();
    });
  }
  $('#aiChips')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ai-say]');
    if (!b) return;
    if (!aiConfigured()) {
      renderConfigState();
      const box = $('#aiConfigBox'); if (box) box.open = true;
      $('#aiKey')?.focus();
      return;
    }
    const input = $('#aiInput');
    if (input) { input.value = b.dataset.aiSay; send(); }
  });
  const syncBox = $('#aiChatSync');
  if (syncBox) syncBox.checked = localStorage.getItem(CHAT_SYNC_KEY) === '1';
  syncBox?.addEventListener('change', () => {
    try { localStorage.setItem(CHAT_SYNC_KEY, syncBox.checked ? '1' : '0'); } catch { /* 静默 */ }
  });
  $('#aiClearChat')?.addEventListener('click', () => {
    history = [];
    saveChat([]);
    const box = $('#aiMsgs');
    if (box) box.innerHTML = '<div class="ai-msg ai-msg-bot">对话已清空。可以重新问，学伴会从当前页面读数重新开始。</div>';
  });
  window.addEventListener('ai-chat-remote', (e) => {
    if (localStorage.getItem(CHAT_SYNC_KEY) !== '1' || !e.detail) return;
    let remote = null;
    try { remote = JSON.parse(e.detail); } catch { return; }
    if (!remote || !Array.isArray(remote.messages)) return;
    const local = loadChat();
    if ((remote.updatedAt || 0) <= (local.updatedAt || 0)) return;
    history = remote.messages.slice(-40);
    try { localStorage.setItem(CHAT_KEY, JSON.stringify({ updatedAt: remote.updatedAt, messages: history })); } catch { /* 静默 */ }
    const box = $('#aiMsgs');
    if (box) {
      box.innerHTML = '';
      history.forEach((m) => renderMsg(m.role, m.content));
      box.scrollTop = box.scrollHeight;
    }
  });
}
