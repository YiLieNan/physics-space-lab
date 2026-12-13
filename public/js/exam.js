// exam.js —— 期末模拟：2023–2024 第一学期《固体物理》期末试卷（齐鲁工业大学）
// 客观题（选择/填空/判断/多选）与综合应用题自动判分，证明题交卷后对照步骤自评。
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEY = 'physics-space-exam-v1';
const TOTAL_MS = 120 * 60 * 1000;

const SECTIONS = [
  {
    id: 'single', title: '一、选择题', note: '每题 2 分，共 10 分', type: 'single', points: 2,
    questions: [
      { id: 's1', tag: '晶体结构', q: '以下哪种晶体结构具有最高的配位数？', options: ['简单立方结构', '体心立方结构', '面心立方结构', '金刚石结构'], answer: 2, explain: '面心立方（FCC）配位数 12；BCC 8，SC 6，金刚石 4。', go: ['lattice', 'real', '去晶格页看配位数'] },
      { id: 's2', tag: '结合', q: '晶体中原子间的结合力主要有：', options: ['离子键', '共价键', '金属键', '以上都是'], answer: 3, explain: '离子键、共价键、金属键都是晶体中常见的结合力；此外还有范德瓦尔斯键和氢键。', go: ['bond', null, '去固体的结合页看五种键'] },
      { id: 's3', tag: '振动', q: '声子是：', options: ['真实的粒子', '准粒子', '光子的一种', '电子的一种'], answer: 1, explain: '声子是晶格振动能量量子的准粒子，不是真实粒子；能量 ε = ħω。', go: ['latt', 'latt-derive', '去晶格振动页看声子'] },
      { id: 's4', tag: '能带', q: '布洛赫定理表明，晶体中电子的波函数具有以下形式：', options: ['ψ_k(r) = u_k(r)e^{ik·r}', 'ψ_k(r) = u_k(r)e^{−ik·r}', 'ψ_k(r) = u_k(r)sin(kr)', 'ψ_k(r) = u_k(r)cos(kr)'], answer: 0, explain: '布洛赫波：平面波 e^{ik·r} 乘上具有晶格周期性的调幅函数 u_k(r)。', go: ['bloch', 'bloch-theorem', '去能带理论页看布洛赫定理'] },
      { id: 's5', tag: '能带', q: '以下关于能带理论的说法，正确的是：', options: ['禁带中不存在电子的能级', '导带中一定有电子', '价带中一定没有电子', '以上说法都不对'], answer: 0, explain: '禁带是允带之间的能量区间，其中没有电子的本征态；导带可以全空，价带可以全满。', go: ['bloch', 'bloch-names', '去分清满带、价带、空带、导带'] }
    ]
  },
  {
    id: 'fill', title: '二、填空题', note: '每题 2 分，共 20 分', type: 'fill', points: 2,
    questions: [
      { id: 'f1', tag: '晶体结构', q: '晶体的基本特征是具有________。', accept: [['周期性'], ['平移对称']], answer: '周期性（平移对称性）', explain: '晶体最本质的特征是原子排列具有平移周期性。', go: ['lattice', 'real', '去晶格页看周期性'] },
      { id: 'f2', tag: '晶体结构', q: '常见的晶体结构有简单立方、体心立方、面心立方和________。', accept: [['六方密排'], ['hcp'], ['六方']], answer: '六方密排（HCP）', explain: '四种最常见的金属结构：SC、BCC、FCC、HCP。', go: ['lattice', 'real', '去晶格页切换 HCP'] },
      { id: 'f3', tag: '结合', q: '原子间的结合能是指________。', accept: [['自由原子', '晶体'], ['能量差']], answer: '自由原子的总能量与晶体总能量之差', explain: '结合能 E_b = E_自由原子 − E_晶体；把晶体拆成自由原子所需的能量。', go: ['bond', 'bond-units', '去换算结合能的单位'] },
      { id: 'f4', tag: '振动', q: '晶格振动的能量量子称为________。', accept: [['声子']], answer: '声子', explain: '晶格振动能量量子化，能量量子 ħω 称为声子。', go: ['latt', 'latt-derive', '去晶格振动页看声子'] },
      { id: 'f5', tag: '能带', q: '电子在晶体中的运动状态可以用________来描述。', accept: [['布洛赫波'], ['能带'], ['波函数']], answer: '布洛赫波（能带）', explain: '晶体中的电子用布洛赫波描述，能量形成能带。', go: ['bloch', 'bloch-theorem', '去能带理论页看布洛赫波'] },
      { id: 'f6', tag: '能带', q: '布洛赫波函数的周期性与________的周期性相同。', accept: [['晶格'], ['周期势场'], ['晶体']], answer: '晶格（周期势场）', explain: '调幅函数 u_k(r) 的周期与晶格势场相同。', go: ['bloch', 'bloch-theorem', '去能带理论页看 u_k(r)'] },
      { id: 'f7', tag: '能带', q: '能隙是指________之间的能量差。', accept: [['导带底', '价带顶'], ['导带和价带'], ['导带', '价带']], answer: '导带底与价带顶之间的能量差', explain: '禁带宽度 E_g = 导带底能量 − 价带顶能量。', go: ['semi', 'semi-solid', '去半导体页看带隙'] },
      { id: 'f8', tag: '能带', q: '金属的导电性主要是由于________的运动。', accept: [['自由电子'], ['费米面附近'], ['电子']], answer: '自由电子（费米面附近的电子）', explain: '金属中未被填满的能带里的电子（费米面附近）参与导电。', go: ['bloch', 'bloch-full', '去满带不导电页看导电机制'] },
      { id: 'f9', tag: '半导体', q: '半导体的导电性能介于________和________之间。', accept: [['导体', '绝缘体']], answer: '导体、绝缘体', explain: '按电阻率数量级：导体 < 半导体 < 绝缘体。', go: ['semi', 'semi-solid', '去半导体页看电阻率标尺'] },
      { id: 'f10', tag: '晶体结构', q: '晶体的对称性可以用________来描述。', accept: [['对称操作'], ['点群'], ['空间群']], answer: '对称操作（点群 / 空间群）', explain: '晶体的对称性由对称操作（转动、反映、反演、平移等）描述，组成点群或空间群。', go: ['systems', 'systems-sym', '去转动立方体收集对称操作'] }
    ]
  },
  {
    id: 'tf', title: '三、判断题', note: '每题 2 分，共 10 分', type: 'tf', points: 2,
    questions: [
      { id: 't1', tag: '晶体结构', q: '所有晶体都具有各向异性。', answer: false, explain: '错。立方晶体的某些物理性质（如电导率、折射率）是各向同性的；各向异性不是所有晶体的所有性质都具备。', go: ['lattice', 'real', '去晶格页看立方结构的对称性'] },
      { id: 't2', tag: '结合', q: '离子晶体的结合力主要是库仑力。', answer: true, explain: '对。离子晶体靠正负离子的库仑吸引结合，排斥项来自电子云重叠。', go: ['bond', 'bond-madelung', '去逐层加马德隆常数'] },
      { id: 't3', tag: '振动', q: '声子的能量与频率成正比。', answer: true, explain: '对。ε = ħω，能量与频率成正比。', go: ['latt', 'latt-derive', '去晶格振动页看声子能量'] },
      { id: 't4', tag: '能带', q: '布洛赫定理只适用于一维晶体。', answer: false, explain: '错。布洛赫定理适用于任意维度的周期性晶格，三维晶体同样成立。', go: ['bloch', 'bloch-theorem', '去能带理论页看三维布洛赫波'] },
      { id: 't5', tag: '半导体', q: '半导体的禁带宽度比绝缘体的禁带宽度大。', answer: false, explain: '错。半导体禁带约 0.1–1.5 eV，绝缘体约 5–10 eV，半导体更小。', go: ['semi', 'semi-solid', '去半导体页对比 NaCl 和 Si'] }
    ]
  },
  {
    id: 'multi', title: '四、多选题', note: '每题 3 分，共 15 分', type: 'multi', points: 3,
    questions: [
      { id: 'm1', tag: '晶体结构', q: '以下属于晶体的有：', options: ['食盐', '玻璃', '石英', '橡胶'], answer: [0, 2], explain: '食盐和石英是晶体；玻璃、橡胶是非晶体。', go: ['lattice', 'real', '去晶格页看晶体结构'] },
      { id: 'm2', tag: '结合', q: '晶体中原子间的结合类型有：', options: ['氢键结合', '范德瓦尔斯结合', '混合键结合', '以上都不是'], answer: [0, 1, 2], explain: '氢键、范德瓦尔斯键、混合键都是晶体中可能出现的结合类型。', go: ['bond', 'bond-covalent-metal', '去固体的结合页看结合类型'] },
      { id: 'm3', tag: '振动', q: '关于晶格振动，以下说法正确的是：', options: ['晶格振动是晶体中原子的热运动', '晶格振动会产生声子', '晶格振动的频率与温度无关', '晶格振动会影响晶体的热学性质'], answer: [0, 1, 2, 3], explain: 'A、B、D 显然正确；C 在谐波近似下成立——频率由力常数和质量决定，温度不改变它（非谐效应会让频率略有漂移，课程口径按无关处理）。', go: ['latt', 'latt-derive', '去晶格振动页看色散关系'] },
      { id: 'm4', tag: '能带', q: '能带理论中，以下说法正确的是：', options: ['能带是由大量的能级组成的', '禁带是由于电子的能量不连续而形成的', '导带中的电子可以自由移动', '价带中的电子不能移动'], answer: [0, 1, 2], explain: 'A 对：能带由大量密集能级组成；B 对：允带之间能量不连续，形成禁带；C 对：导带中的电子在外场下可以移动；D 错：价带电子本身能运动，只是满带没有净电流。', go: ['bloch', 'bloch-names', '去分清满带、价带、导带'] },
      { id: 'm5', tag: '半导体', q: '以下关于半导体的说法，正确的是：', options: ['本征半导体中没有载流子', '杂质半导体分为 n 型和 p 型', '半导体的导电性能可以通过掺杂来改变', '半导体的导电性随温度升高而增强'], answer: [1, 2, 3], explain: 'A 错：本征半导体热激发后也有电子-空穴对；B、C、D 都对。', go: ['semi', 'semi-dope', '去半导体页掺杂'] }
    ]
  },
  {
    id: 'proof', title: '五、证明题', note: '每题 15 分，共 30 分', type: 'proof', points: 15,
    questions: [
      {
        id: 'p1', tag: '振动', q: '证明在一维晶格中，晶格振动的色散关系为 ω = 2√(β/m)·|sin(ka/2)|，其中 β 是原子间力常数，m 是原子质量，a 是晶格常数，k 是波矢。',
        steps: [
          '第 n 个原子的运动方程：m·d²uₙ/dt² = β(uₙ₊₁ + uₙ₋₁ − 2uₙ)',
          '设格波解 uₙ = A·e^{i(kna−ωt)}，代入',
          'mω² = β(2 − e^{ika} − e^{−ika}) = 2β(1 − cos ka)',
          '用 1 − cos ka = 2sin²(ka/2)，得 ω² = (4β/m)sin²(ka/2)',
          '开方：ω = 2√(β/m)·|sin(ka/2)|'
        ],
        go: ['latt', 'latt-derive', '去做一遍七步推导']
      },
      {
        id: 'p2', tag: '能带', q: '证明布洛赫波函数 ψ_k(r) = u_k(r)e^{ik·r} 满足薛定谔方程 [−ħ²/2m ∇² + V(r)]ψ_k(r) = E_kψ_k(r)，其中 V(r) 是晶体的周期性势场。',
        steps: [
          '平移算符 T_R：T_Rψ(r) = ψ(r+R)。因为 V(r+R)=V(r)，[H,T_R]=0',
          'H 与所有 T_R 有共同本征态：T_Rψ = λ(R)ψ',
          'λ(R) 满足 λ(R+R′)=λ(R)λ(R′)，且 |λ|=1，所以 λ(R)=e^{ik·R}',
          '即 ψ_k(r+R)=e^{ik·R}ψ_k(r)。令 ψ_k(r)=e^{ik·r}u_k(r)，得 u_k(r+R)=u_k(r)',
          '把 ψ_k 代入定态薛定谔方程，u_k 满足相应的周期势方程，ψ_k 满足原方程'
        ],
        go: ['bloch', 'bloch-theorem', '去能带理论页看布洛赫定理']
      }
    ]
  },
  {
    id: 'app', title: '六、综合应用题', note: '15 分', type: 'app', points: 15,
    questions: [{
      id: 'a1', tag: '半导体',
      q: '已知某半导体材料的禁带宽度 E_g = 1.2 eV，室温 T = 300 K 下本征载流子浓度 n_i = 1.5×10¹⁰ cm⁻³。\n(1) 计算该半导体在室温下导带底电子的有效状态密度 N_c 和价带顶空穴的有效状态密度 N_v。\n(2) 若掺入施主杂质，施主浓度 N_d = 10¹⁶ cm⁻³，计算室温下该杂质半导体的电子浓度 n 和空穴浓度 p。',
      parts: [
        { key: 'nc', label: 'N_c（cm⁻³）', answer: 1.8e20, tol: 0.3e20 },
        { key: 'nv', label: 'N_v（cm⁻³）', answer: 1.8e20, tol: 0.3e20 },
        { key: 'n', label: 'n（cm⁻³）', answer: 1e16, tol: 0.2e16 },
        { key: 'p', label: 'p（cm⁻³）', answer: 2.25e4, tol: 0.4e4 }
      ],
      solution: [
        'n_i² = N_c N_v·e^(−E_g/k_BT)。题目没有给有效质量比，按 N_c = N_v 处理。',
        'k_BT = 0.02585 eV，E_g/(2k_BT) = 23.2，e^23.2 ≈ 1.2×10¹⁰',
        'N_c = N_v = n_i·e^(E_g/2k_BT) ≈ 1.5×10¹⁰ × 1.2×10¹⁰ ≈ 1.8×10²⁰ cm⁻³',
        '掺施主后 N_d = 10¹⁶ ≫ n_i，室温下施主全电离：n ≈ N_d = 10¹⁶ cm⁻³',
        'p = n_i²/n ≈ (1.5×10¹⁰)² / 10¹⁶ ≈ 2.25×10⁴ cm⁻³'
      ],
      go: ['semi', 'semi-dope', '去半导体页看掺杂与电离']
    }]
  }
];

const TAG_COLORS = { '晶体结构': 'var(--accent)', '结合': 'var(--blue)', '振动': 'var(--amber)', '能带': 'var(--purple)', '半导体': 'var(--red)' };
const state = { startedAt: 0, endAt: 0, answers: {}, submitted: false, selfScore: 0 };
let deps = { goTo: () => {}, routeGo: () => {}, showToast: () => {} };
let timerId = 0;

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') Object.assign(state, { startedAt: s.startedAt || 0, endAt: s.endAt || 0, answers: s.answers || {}, submitted: !!s.submitted, selfScore: Number(s.selfScore) || 0 });
  } catch { /* 忽略坏存档 */ }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 隐私模式静默 */ }
}
const allQuestions = () => SECTIONS.flatMap((sec) => sec.questions.map((q) => ({ ...q, sec })));
const fmtTime = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(t / 60), s = t % 60; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
const remaining = () => (state.endAt ? state.endAt - Date.now() : TOTAL_MS);
const parseNum = (raw) => {
  let t = String(raw).trim().replace(/[−–—]/g, '-').replace(/[,，\s]/g, '');
  t = t.replace(/[×xX*]10\^?(-?\d+)/g, 'e$1').replace(/10\^(-?\d+)/g, '1e$1').replace(/\^/g, '');
  return Number(t);
};
const norm = (s) => String(s).toLowerCase().replace(/[\s，。；、,.;:：()（）"“”]/g, '');
function fillOk(q, raw) {
  const v = norm(raw); if (!v) return false;
  return q.accept.some((group) => group.every((k) => v.includes(norm(k))));
}
function multiOk(q, ans) {
  const a = Array.isArray(ans) ? [...ans].sort() : [];
  return a.length === q.answer.length && a.every((v, i) => v === [...q.answer].sort()[i]);
}
function scoreQuestion(q) {
  const a = state.answers[q.id];
  if (q.sec.type === 'single') return a === q.answer ? q.sec.points : 0;
  if (q.sec.type === 'tf') return a === q.answer ? q.sec.points : 0;
  if (q.sec.type === 'multi') return multiOk(q, a) ? q.sec.points : 0;
  if (q.sec.type === 'fill') return fillOk(q, a) ? q.sec.points : 0;
  if (q.sec.type === 'app') {
    const parts = q.parts || []; let hit = 0;
    parts.forEach((p) => { const v = parseNum(state.answers[q.id + ':' + p.key]); if (Number.isFinite(v) && Math.abs(v - p.answer) <= p.tol) hit += 1; });
    return parts.length ? (q.sec.points * hit) / parts.length : 0;
  }
  return 0;
}
const objectiveScore = () => SECTIONS.filter((s) => ['single', 'fill', 'tf', 'multi', 'app'].includes(s.type)).flatMap((s) => s.questions.map((q) => ({ ...q, sec: s }))).reduce((sum, q) => sum + scoreQuestion(q), 0);
const OBJECTIVE_MAX = 70;
const PROOF_MAX = 30;

function topicWeights() {
  const w = {};
  SECTIONS.forEach((sec) => sec.questions.forEach((q) => { w[q.tag] = (w[q.tag] || 0) + sec.points; }));
  return w;
}
function renderTopics() {
  const w = topicWeights(), max = Math.max(...Object.values(w), 1);
  $('#examTopics').innerHTML = Object.entries(w).map(([tag, pts]) => `<div class="exam-topic"><div class="exam-topic-top"><span>${esc(tag)}</span><b>${pts} 分</b></div><div class="mastery-bar"><i style="width:${(pts / max) * 100}%;background:${TAG_COLORS[tag] || 'var(--accent)'}"></i></div></div>`).join('');
}
function goLink(q) {
  if (!q.go) return '';
  const [view, act, label] = q.go;
  return `<button class="quiz-go exam-go" data-exam-view="${esc(view)}" data-exam-act="${act ? esc(act) : ''}">→ ${esc(label)}</button>`;
}
function answerText(q) {
  if (q.sec.type === 'single') return `${'ABCD'[q.answer]}. ${q.options[q.answer]}`;
  if (q.sec.type === 'tf') return q.answer ? '对' : '错';
  if (q.sec.type === 'multi') return q.answer.map((i) => `${'ABCD'[i]}. ${q.options[i]}`).join('；');
  if (q.sec.type === 'fill') return q.answer;
  return '';
}
function inputDisabled() { return !state.startedAt || state.submitted ? ' disabled' : ''; }

function renderQuestion(q) {
  const a = state.answers[q.id], dis = inputDisabled();
  const got = state.submitted && q.sec.type !== 'proof' ? scoreQuestion(q) : 0;
  const result = state.submitted ? (q.sec.type === 'proof' ? null : got >= q.sec.points ? 'ok' : got > 0 ? 'part' : 'bad') : '';
  let body = '';
  if (q.sec.type === 'single') {
    body = `<div class="exam-options">${q.options.map((o, i) => `<label class="exam-opt${a === i ? ' sel' : ''}"><input type="radio" name="${q.id}" value="${i}"${a === i ? ' checked' : ''}${dis} /><span>${'ABCD'[i]}. ${esc(o)}</span></label>`).join('')}</div>`;
  } else if (q.sec.type === 'multi') {
    const arr = Array.isArray(a) ? a : [];
    body = `<div class="exam-options">${q.options.map((o, i) => `<label class="exam-opt${arr.includes(i) ? ' sel' : ''}"><input type="checkbox" name="${q.id}" value="${i}"${arr.includes(i) ? ' checked' : ''}${dis} /><span>${'ABCD'[i]}. ${esc(o)}</span></label>`).join('')}</div>`;
  } else if (q.sec.type === 'tf') {
    body = `<div class="exam-options exam-tf">${[[true, '对'], [false, '错']].map(([v, t]) => `<label class="exam-opt${a === v ? ' sel' : ''}"><input type="radio" name="${q.id}" value="${v}"${a === v ? ' checked' : ''}${dis} /><span>${t}</span></label>`).join('')}</div>`;
  } else if (q.sec.type === 'fill') {
    body = `<input class="exam-fill" type="text" data-exam-fill="${q.id}" value="${esc(a || '')}" placeholder="填答案"${dis} />`;
  } else if (q.sec.type === 'app') {
    body = `<div class="exam-app-grid">${q.parts.map((p) => `<label class="exam-app-part"><span>${esc(p.label)}</span><input type="text" data-exam-app="${q.id}:${p.key}" value="${esc(state.answers[q.id + ':' + p.key] || '')}" placeholder="如 1.8e20"${dis} /></label>`).join('')}</div>`;
  } else if (q.sec.type === 'proof') {
    body = state.submitted ? `<details class="exam-proof" open><summary>证明步骤</summary><ol>${q.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></details>` : '<p class="control-help" style="margin:8px 0 0">先在纸上推一遍，交卷后对照步骤。</p>';
  }
  const ref = answerText(q);
  const verdict = result === 'ok' ? '答对了' : result === 'part' ? '部分正确' : '没答对';
  const explain = state.submitted && q.sec.type !== 'proof' ? `<div class="exam-explain"><b>${verdict} · ${ref ? '参考答案：' + esc(ref) : '参考答案见下方步骤'}</b><p>${esc(q.explain || '')}</p>${q.sec.type === 'app' ? `<ol>${(q.solution || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${goLink(q)}</div>` : '';
  return `<div class="exam-q ${result}" data-q="${q.id}"><div class="exam-q-head"><span class="exam-tag">${esc(q.tag)}</span><b>${esc(q.q).replace(/\n/g, '<br/>')}</b><span class="exam-pts">${q.sec.points} 分</span></div>${body}${explain}</div>`;
}
function renderPaper() {
  const host = $('#examPaper');
  if (!host) return;
  host.innerHTML = SECTIONS.map((sec) => `<section class="panel exam-section"><div class="panel-head"><div><h3>${esc(sec.title)}</h3><span class="control-help">${esc(sec.note)}</span></div></div>${sec.questions.map((q) => renderQuestion({ ...q, sec })).join('')}</section>`).join('');
  host.querySelectorAll('input[type="radio"]').forEach((el) => el.addEventListener('change', () => {
    const q = allQuestions().find((x) => x.id === el.name); if (!q) return;
    state.answers[el.name] = q.sec.type === 'tf' ? el.value === 'true' : Number(el.value);
    save(); if (state.submitted) renderExamPage();
  }));
  host.querySelectorAll('input[type="checkbox"]').forEach((el) => el.addEventListener('change', () => {
    const arr = Array.isArray(state.answers[el.name]) ? state.answers[el.name] : [];
    const v = Number(el.value);
    state.answers[el.name] = el.checked ? [...new Set([...arr, v])] : arr.filter((x) => x !== v);
    save();
  }));
  host.querySelectorAll('[data-exam-fill]').forEach((el) => el.addEventListener('input', () => { state.answers[el.dataset.examFill] = el.value; save(); }));
  host.querySelectorAll('[data-exam-app]').forEach((el) => el.addEventListener('input', () => { state.answers[el.dataset.examApp] = el.value; save(); }));
  host.querySelectorAll('[data-exam-view]').forEach((el) => el.addEventListener('click', () => {
    deps.goTo(el.dataset.examView);
    if (el.dataset.examAct) setTimeout(() => deps.routeGo(el.dataset.examAct), 30);
  }));
}
function renderResult() {
  const host = $('#examResult');
  if (!host) return;
  if (!state.submitted) { host.innerHTML = state.startedAt ? '<p class="control-help" style="margin:0">计时中。交卷后客观题和综合题自动判分，证明题对照步骤自评。</p>' : '<p class="control-help" style="margin:0">点「开始模拟」开始 120 分钟计时；也可以先浏览题目，计时开始后再作答。</p>'; return; }
  const obj = objectiveScore();
  host.innerHTML = `<div class="exam-score"><b id="examTotalScore">${trim1(obj + state.selfScore)}</b><span>/ 100</span></div>
    <div class="fact-row"><span>客观题 + 综合应用</span><strong>${trim1(obj)} / ${OBJECTIVE_MAX}</strong></div>
    <div class="fact-row"><span>证明题（自评）</span><strong><input id="examSelfScore" type="number" min="0" max="${PROOF_MAX}" step="1" value="${state.selfScore}" /> / ${PROOF_MAX}</strong></div>
    <p class="control-help" style="margin:8px 0 0">客观题按答案自动判分；证明题请对照步骤给自己 0–30 分。</p>`;
  $('#examSelfScore')?.addEventListener('input', (e) => {
    state.selfScore = Math.min(PROOF_MAX, Math.max(0, Number(e.target.value) || 0));
    save();
    const total = $('#examTotalScore');
    if (total) total.textContent = trim1(obj + state.selfScore);
  });
}
const trim1 = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace(/\.0$/, ''));
function renderTimer() {
  const el = $('#examTimer'), st = $('#examStatus');
  if (!el) return;
  if (!state.startedAt) { el.textContent = '120:00'; if (st) st.textContent = '未开始'; return; }
  if (state.submitted) { el.textContent = '已交卷'; if (st) st.textContent = '已交卷'; return; }
  const left = remaining();
  el.textContent = fmtTime(left);
  if (st) st.textContent = left > 0 ? '计时中' : '时间到';
  if (left <= 0) submitExam(true);
}
function renderExamPage() {
  renderTopics(); renderPaper(); renderResult(); renderTimer();
  const start = $('#examStart');
  if (start) { start.disabled = !!state.startedAt && !state.submitted; start.textContent = !state.startedAt ? '开始模拟' : state.submitted ? '再考一次' : '计时中'; }
  const submit = $('#examSubmit');
  if (submit) submit.disabled = !state.startedAt || state.submitted;
  const reset = $('#examReset');
  if (reset) reset.disabled = !state.startedAt && !state.submitted;
}
function startExam() {
  if (state.startedAt && !state.submitted) return;
  Object.assign(state, { startedAt: Date.now(), endAt: Date.now() + TOTAL_MS, answers: {}, submitted: false, selfScore: 0 });
  save(); renderExamPage(); deps.showToast('开始计时：120 分钟');
}
function submitExam(auto = false) {
  if (!state.startedAt || state.submitted) return;
  state.submitted = true; save(); renderExamPage();
  deps.showToast(auto ? '时间到，已自动交卷' : `已交卷：客观题 + 综合应用 ${trim1(objectiveScore())} / ${OBJECTIVE_MAX}`);
}
function resetExam() {
  if (!state.startedAt && !state.submitted) return;
  if (!window.confirm('重新开始会清空这次作答，确定吗？')) return;
  Object.assign(state, { startedAt: 0, endAt: 0, answers: {}, submitted: false, selfScore: 0 });
  save(); renderExamPage();
}
export function initExam(d) {
  deps = { ...deps, ...d };
  load(); renderExamPage();
  $('#examStart')?.addEventListener('click', () => {
    if (state.submitted) {
      if (!window.confirm('重新开始会清空这次作答，确定吗？')) return;
      Object.assign(state, { startedAt: 0, endAt: 0, answers: {}, submitted: false, selfScore: 0 });
      save();
    }
    startExam();
  });
  $('#examSubmit')?.addEventListener('click', () => { if (window.confirm('确定交卷？')) submitExam(false); });
  $('#examReset')?.addEventListener('click', resetExam);
  if (timerId) clearInterval(timerId);
  timerId = setInterval(() => { if (state.startedAt && !state.submitted) renderTimer(); }, 1000);
}
export function renderExamPagePublic() { renderExamPage(); }
