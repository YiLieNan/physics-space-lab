// notes-map.js —— 笔记对照页：48 页课堂笔记拆成 60 个知识点，逐条登记页码、动手实验和对应题目。
// 「已动手」只认真实操作（在对应实验的控件或画布上动过）；掌握度取题库里最近一次的答题结果。
// 五章的页码都已逐页核对。
import { questionsById, renderQuiz } from './quiz.js?v=0.33.0';

const TOUCH_KEY = 'physics-space-notes-v1';
const QUIZ_KEY = 'physics-space-quiz-v1';
const P = (id, page, title, brief, status, demo, quiz = []) => ({ id, page, title, brief, status, demo, quiz });
// demo = 去哪个页面（view）、要不要把实验调到某个状态（act）、按钮文案、哪些控件算「动手」（touch 选择器）
const D = (view, act, label, touch) => ({ view, act, label, touch });
const LAT = '#structureSelect';
const CH1 = [
  P('c1-01', 'p1', '简单立方、体心立方、面心立方', '三种常见结构的基矢、原胞体积、最近邻数与距离，以及各自的典型晶体。', 'ok', D('lattice', 'real', '去晶胞视图切换结构', LAT), ['lat-coordination']),
  P('c1-02', 'p1', '密堆积与配位数', '六角密排和面心立方的配位数都是 12，金刚石结构只有 4；由同一种元素组成的叫元素晶体。', 'ok', D('lattice', 'real', '去看 HCP、FCC、金刚石', LAT), ['lat-fcc-stack', 'lat-coordination']),
  P('c1-03', 'p2', '简单化合物晶体', 'NaCl 型、CsCl 型、闪锌矿型三种典型结构，以及各自的典型晶体。', 'ok', D('lattice', 'real', '去看 NaCl、CsCl、ZnS', LAT), ['lat-cscl-lattice']),
  P('c1-04', 'p2–3', '布拉菲格子 + 基元 = 晶体结构', '格点是周期性的抽象，每个格点上挂着的内容叫基元。', 'ok', D('lattice', 'real', '选 NaCl 看两套原子', LAT), ['lat-basis']),
  P('c1-05', 'p2', '14 种布拉维格子，7 大晶系', '自然界的布拉维格子只有 14 种，按对称性归入七个晶系。', 'ok', D('systems', null, '去看晶系速查'), ['lat-systems', 'lat-bravais']),
  P('c1-06', 'p2–3', '简单晶格与复式晶格', '简单格子必须由同种元素组成；但同种元素不一定是简单格子——金刚石、HCP 都是复式格子。', 'ok', D('lattice', 'real', '选金刚石 C 看两个子格', LAT), ['lat-simple-complex']),
  P('c1-07', 'p3–4', '晶格基矢与格矢', 'R = l₁a₁+l₂a₂+l₃a₃，系数都是整数；对于一个点阵，基矢的选择不唯一。', 'ok', D('cell', 'cell-alt', '去换一组基矢', '#cellVec0,#cellVec1,#cellVec2,#cellPresets'), ['cell-basis-unique']),
  P('c1-08', 'p3', '原胞', '空间点阵最小的重复单元，只含一个格点；体积 Ω = a₁·(a₂×a₃)，取法不同、体积相同。', 'ok', D('cell', 'cell-primitive', '去手术台看原胞', '#cellVec0,#cellVec1,#cellVec2,#cellPresets'), ['cell-volume']),
  P('c1-09', 'p4', '晶胞与原胞', '晶胞（晶体学单胞）照顾对称性：SC、BCC、FCC 的轴矢、体积与原子个数对照。', 'ok', D('cell', 'cell-surgery', '去数格点', '#cellVec0,#cellVec1,#cellVec2,#cellPresets'), ['cell-count']),
  P('c1-10', 'p5', '维格纳–赛茨原胞', '以格点为中心，到近邻格点连线的中垂面围成；只含一个格点，还保留了点对称性。', 'ok', D('cell', 'cell-ws', '去把 WS 原胞切出来', '#ws2Lattice,#ws2Shells,#ws3Bravais,#ws3Shells,#ws2Canvas,#ws3Canvas'), ['cell-ws', 'cell-ws-shape', 'cell-ws-euler']),
  P('c1-11', 'p5–6', '晶向指数与等效晶向族', '晶列的方向记作 [l₁l₂l₃]；对称性联系的晶向并成 ⟨100⟩、⟨110⟩、⟨111⟩ 族。', 'ok', D('miller', 'miller-dir', '去点两个格点', '#dirFamily,#dirClear,[data-dir-preset],[data-miller-mode="dir"]'), ['miller-dir', 'miller-family-dir', 'miller-read-dir']),
  P('c1-12', 'p6–7', '密勒指数', '截距 → 取倒数 → 通分成整数，只通分不约分。笔记里的三道例题都能在这里调出来。', 'ok', D('miller', 'miller-plane', '去调三个截距', '#planeInt0,#planeInt1,#planeInt2,[data-plane-preset]'), ['miller-recipe', 'miller-sum', 'miller-no-reduce', 'miller-read-plane']),
  P('c1-13', 'p7', '等效晶面族 {hkl}', '{100} 3 个取向、{110} 6 个、{111} 4 个；立方晶体里，面指数就是法线的方向指数。', 'ok', D('miller', 'miller-family', '去看等效族', '#familySelect,#familyDirs'), ['miller-family-plane', 'miller-normal']),
  P('c1-14', 'p7', '密勒指数的意义', '指数简单 → 面间距大 → 面密度大 → 衍射强，所以衍射常选低指数面。', 'ok', D('miller', 'miller-density', '去逐个数原子', '#familyStructure,[data-miller-mode="density"]'), ['miller-pd-count', 'miller-densest', 'miller-dspacing', 'diff-bragg']),
  P('c1-15', 'p8', '倒格子与倒格子基矢', 'b₁、b₂、b₃ 的定义，aᵢ·bⱼ = 2πδᵢⱼ，倒格矢 G = h₁b₁+h₂b₂+h₃b₃。', 'ok', D('lattice', 'reciprocal', '去倒格子视图选一个 G', '#structureSelect,#latticeCanvas,[data-lattice-mode],[data-g-hkl]'), ['lat-dual-def', 'lat-recip-b']),
  P('c1-16', 'p8–9', '正格子与倒格子的关系', 'R·G = 2πN；Ω* = (2π)³/Ω；G 垂直于 (hkl) 且 |G| = 2π/d。', 'ok', D('lattice', 'reciprocal', '去选一个倒格点，验证 R·G = 2πN', '#structureSelect,#latticeCanvas,[data-lattice-mode],[data-g-hkl]'), ['lat-rg', 'lat-g-plane', 'ft-scaling']),
  P('c1-17', 'p9', '几种晶格的正格子与倒格子', 'SC↔SC、BCC↔FCC、FCC↔BCC（笔记图 1.2.8）。', 'ok', D('lattice', 'compare', '去双空间视图对照', '#structureSelect,#latticeCanvas,[data-lattice-mode]'), ['lat-recip-type', 'lat-dual-scale', 'lat-bz-shape']),
  P('c1-18', 'p10', '对称操作与对称素', '立方体有 24 个转动对称操作（9 + 6 + 8 + 1），加入中心反演共 48 个；对称素概括一个物体的对称性。', 'ok', D('systems', 'systems-sym', '去转动立方体收集对称操作', '#symAxes,#symAngle,#symPlay,#symTry,#symInvert'), ['sym-count', 'sym-fdiag', 'sym-axis', 'sym-total', 'sym-inversion'])
];

export const NOTES = [
  { id: 'ch1', title: '第一章 · 晶体结构', range: 'p1–10', verified: true, phase: '第二期', points: CH1 },
  { id: 'ch2', title: '第二章 · 固体的结合', range: 'p11–16', verified: true, phase: '第二期', points: [
    P('b2-01', 'p11', '结合能 E_b = E_N − E_0', '自由原子的总能量与晶体总能量之差；单位有 kcal/mol、kJ/mol、eV/atom。', 'ok', D('bond', 'bond-units', '去换算结合能的单位', '#bondEvIn,[data-bond-ev]'), ['bond-eb', 'bond-units']),
    P('b2-02', 'p12', '原子间的势能与作用力', 'u(r) = −A/rᵐ + B/rⁿ；f = −du/dr；平衡间距 r₀、引力最大处 rₘ、抗张强度。', 'ok', D('bond', 'bond-well', '去势能井里拖一拖原子', '#bondM,#bondN,#bondPull,[data-bond-preset],#bondShowF,#bondResetWell'), ['bond-eq', 'bond-rm']),
    P('b2-03', 'p13', '离子晶体：三种类型', 'NaCl 型两套面心立方、CsCl 型两套简单立方、ZnS 型两套面心立方；配位数 6、8、4。', 'ok', D('bond', 'bond-lattice', '去把两套子格拆开', '#bondStructure,#bondExplode,#bondCells'), ['bond-struct', 'bond-sublattice']),
    P('b2-04', 'p13–14', '马德隆常数与离子晶体的结合能', '库仑项 μz²e²/(4πε₀r₀) 与排斥项 B/rⁿ；E_b = Nμz²e²(1 − 1/n)/(8πε₀r₀)。', 'ok', D('bond', 'bond-madelung', '去把 ±q/r 一层层加出来', '#bondMethod,#bondStep,[data-bond-play],#bondMu,#bondZ,#bondR0,#bondBornN,#bondNoRepel'), ['bond-madelung', 'bond-madelung-why', 'bond-cohesion']),
    P('b2-05', 'p14–15', '共价结合', '共用电子对；饱和性与方向性；金刚石结构配位数 4、键角 109.47°。', 'ok', D('bond', 'bond-covalent', '去看四根键的方向', '#bondTetra,#bondAngles'), ['bond-covalent']),
    P('b2-06', 'p15', '金属结合', '价电子共有化；面心立方、六角密堆积配位数 12，体心立方配位数 8。', 'ok', D('bond', 'bond-covalent-metal', '去数金属原子的最近邻', '#bondNumbers'), ['bond-metal']),
    P('b2-07', 'p15–16', '范德瓦耳斯结合', '瞬时电偶极矩的感应作用，结合力弱、熔点低、硬度小。', 'ok', D('bond', 'bond-well-vdw', '去看范德瓦耳斯的浅势能井', '#bondPresetVdw'), ['bond-vdw']),
    P('b2-08', 'p16', '负电性', 'x = 0.18 ×（电离能 + 亲和能），单位 eV；周期表上的趋势与例外。', 'ok', D('bond', 'bond-en', '去周期表上点一个元素', '#bondPickPair'), ['bond-en', 'bond-en-trend', 'bond-en-pick'])
  ] },
  { id: 'ch3', title: '第三章 · 晶格振动', range: 'p17–33', verified: true, phase: '第三期', points: [
    P('c3-01', 'p17–18', '绝热近似、简谐近似与简正坐标', '原子核在电子云的势场中振动；恢复力只取线性项；能量为 (n+½)ħω。', 'ok', D('latt', 'latt-harm', '去势阱里加减声子', '#lattHn,#lattHParabola'), ['latt-adiabatic', 'latt-harmonic', 'latt-quantum']),
    P('c3-02', 'p18、22、47', '一维单原子链的色散关系', 'ω² = (4β/m)sin²(aq/2)——笔记里推导了三遍，考试重点。', 'ok', D('latt', 'latt-derive', '去推导闯关自己推一遍', '[data-latt-track="mono"]'), ['phonon-mass', 'latt-derive-mono']),
    P('c3-03', 'p19', '格波的物理意义', 'λ = 2π/q，相速度 v = ω/q，相邻原子的位相差是 aq。', 'ok', D('latt', 'latt-alias', '去看两种波长和相位差', '#lattAliasQ'), ['latt-phase', 'latt-lambda']),
    P('c3-04', 'p19', '两种波长描述同一振动', 'λ₁ = 4a 与 λ₂ = 4a/5 在格点上的位移完全相同，所以 q 只需取第一布里渊区。', 'ok', D('latt', 'latt-alias-only', '把曲线藏起来，只看原子', '#lattAliasOnly,#lattAliasNotes'), ['latt-alias', 'latt-alias-lambda']),
    P('c3-05', 'p20', '周期性边界条件', '把链首尾相接，q = 2πl/(Na)，只能取 N 个分立值；格波数等于自由度数。', 'ok', D('latt', 'latt-ring', '去环上把 N 个 q 收集齐', '#lattRingL,#lattRingN,#lattRingSnap,#lattRingNext'), ['latt-bk', 'latt-bk-count', 'latt-bk-why']),
    P('c3-06', 'p21', '色散曲线的性质', '偶函数、周期 2π/a，ω_max = 2√(β/m)；只有 0 ≤ ω ≤ ω_max 的格波能传播，相当于低通滤波器。', 'ok', D('latt', 'latt-lowpass', '去滤波器里试高于 ω_max 的频率', '#lattFilterCtrl[data-kind="mono"] #lattFilterW,#lattFilterCtrl[data-kind="mono"] #lattFilterSweep'), ['latt-lowpass']),
    P('c3-07', 'p21–22', '长波极限与短波极限', '长波像声波，晶格可看作连续介质；λ = 2a 时相邻原子反相，是驻波。', 'ok', D('phonon', 'phonon-kmax', '去把 k 拉到边界'), ['phonon-longwave', 'phonon-sound', 'phonon-standing', 'phonon-boundary']),
    P('c3-08', 'p22–23、28', '声子', '格波的能量量子 ħω；平均声子数 n̄ = 1/(e^{ħω/k_BT} − 1)；声子是一种准粒子、能量和动量是 ħω、ħq。', 'ok', D('thermal', 'thermal-stat', '去抽 100 次数一数声子', '#thStatT,#thStatQ,#thStatDraw,#thStatClear'), ['latt-phonon', 'phonon-bose-limit', 'phonon-high', 'phonon-low', 'phonon-fluct', 'phonon-p0', 'phonon-zero']),
    P('c3-09', 'p23–26', '一维双原子链', '声学支与光学支、频率隙、带通滤波器，以及三个特征频率。', 'ok', D('latt', 'latt-di', '去双原子链上拖动标记', '#lattFilterCtrl[data-kind="di"] #lattFilterW,#lattFilterCtrl[data-kind="di"] #lattFilterRatio,#lattFilterCtrl[data-kind="di"] #lattFilterGap,#lattDiQ,#lattDiRatio,[data-latt-branch],#lattDiLong,#lattDiEdge,[data-latt-track="di"]'), ['latt-di-bz', 'latt-di-long', 'latt-di-omega', 'latt-di-ratio', 'latt-bandpass', 'latt-derive-di']),
    P('c3-10', 'p27', '三维晶格振动', '原胞含 n 个原子时有 3n 支格波：3 支声学支、3n−3 支光学支。', 'ok', D('latt', 'latt-br', '去数一数原胞里有几个原子', '#lattBrCrystal,#lattBrN,#lattBrReveal,#lattBrAgain,[data-latt-pol]'), ['latt-3n', 'latt-3n-total', 'latt-no-optical', 'latt-lt']),
    P('c3-11', 'p28', '布里渊区', '倒格子的维格纳–赛茨原胞；每个布里渊区的体积等于倒格子原胞的体积 (2π)³/Ω。', 'ok', D('latt', 'latt-bzvol', '去常规立方胞里数倒格点', '#lattBzType,[data-bz-kind],#lattBzReveal,#lattBzAgain'), ['lat-bz', 'latt-bz-vol', 'latt-bz-count', 'latt-bz-vol-bcc', 'latt-bz-same']),
    P('c3-12', 'p28', '长光学波与黄昆方程', '描写离子相对振动的动力学方程；离子相对位移产生的极化与宏观电场的附加极化；b₁₂ = b₂₁。', 'ok', D('latt', 'latt-huang', '去看正负离子怎么振、电场怎么来', '#lattHuangW,[data-latt-huang-mode],#lattHuangZ,#lattHuangE'), ['latt-huang-move', 'latt-huang-eq', 'latt-huang-sym', 'latt-huang-lo', 'latt-huang-lst', 'latt-huang-lst-model']),
    P('c3-13', 'p29', '振动谱的实验测定', '中子非弹性散射最有效；可见光的喇曼散射测光学声子、布里渊散射测声学声子；X 射线能量分辨不够。', 'ok', D('latt', 'latt-probe', '去换探针碰一碰晶格', '#lattProbeKind,#lattProbeE,#lattProbeQ,[data-latt-probe-branch],#lattProbeZone'), ['latt-probe-why', 'latt-probe-how', 'latt-probe-limit', 'latt-probe-xray', 'latt-probe-raman', 'latt-probe-k']),
    P('c3-14', 'p30', '爱因斯坦与德拜的热容模型', '爱因斯坦：所有原子同频，忽略了各格波的频率差别；德拜：连续介质、考虑频率分布，低温下 C_v ∝ T³。', 'ok', D('thermal', 'thermal-heat', '去比一比三个模型的热容', '#thHeatT,#thHeatRatio,[data-th-mat]'), ['heat-einstein', 'heat-debye', 'heat-low', 'heat-einstein-low', 'heat-t3', 'heat-diamond', 'heat-dp']),
    P('c3-15', 'p31', '模式密度 g(ω)', 'g(ω)dω 是 ω 到 ω+dω 之间的模式数；一维单原子链 g(ω) = 2N/(π√(ω_m²−ω²))；三维低频 g ∝ ω²。', 'ok', D('thermal', 'thermal-modes', '去拖频率窗口数模式', '#thModesKind,#thModesN,#thModesW'), ['modes-def', 'modes-total', 'modes-mono', 'modes-edge', 'modes-3d', 'modes-gap', 'modes-share']),
    P('c3-16', 'p32–33', '热传导与倒逆过程', 'j⃗ = −κ∇T，κ = (1/3)C_v v̄l̄；声子气体的平均自由程；倒逆过程使热流方向改变。', 'ok', D('thermal', 'thermal-umklapp', '去让两个声子相撞', '#thUmkQ1,#thUmkQ2,#thUmkU,#thUmkN,#thUmkOpp,#thCondL,#thCondLen,#thCondBoundary,#thCondDefect,#thCondUmklapp'), ['umk-def', 'umk-when', 'umk-num', 'umk-normal', 'cond-fourier', 'cond-kinetic', 'cond-mfp', 'cond-ballistic', 'cond-temp']),
    P('c3-17', 'p33', '热膨胀', '来自原子间的非简谐作用：势能曲线不对称；简谐近似下没有热膨胀。', 'ok', D('thermal', 'thermal-expand', '去看势阱的不对称', '#thExpT,#thExpParabola,#thExpMat,#thExpDT'), ['expand-cause', 'expand-sym', 'expand-dir', 'expand-zero', 'expand-al'])
  ] },
  { id: 'ch4', title: '第四章 · 能带理论', range: 'p34–41', verified: true, phase: '第五期', points: [
    P('c4-01', 'p34', '三大近似', '绝热近似、平均场近似、周期场近似；能带理论是单电子近似的理论，能带的形成不取决于晶态还是非晶态。', 'ok', D('bloch', 'bloch-approx', '去打开三道闸门', '#blApAdiabatic,#blApMean,#blApPeriodic,#blApDelta'), ['approx-adiabatic', 'approx-order', 'approx-mean', 'approx-single']),
    P('c4-02', 'p35–36', '布洛赫定理', 'ψ(r+Rₙ) = e^(ik·Rₙ)ψ(r)：调幅平面波 e^(ikr)u(r)；k 表示原胞间波函数的相位变化，ħk 叫准动量。', 'ok', D('bloch', 'bloch-theorem', '去拖相位点看调幅平面波', '#blBlK,#blBlU'), ['bloch-form', 'bloch-phase', 'bloch-k', 'bloch-quasi', 'bloch-factor']),
    P('c4-03', 'p36', '习题：求布洛赫函数的 k', 'sin(πx/a)、i·cos(3πx/a) 平移一个周期反号，e^(ika) = −1；Σf(x−na) 不变，e^(ika) = 1。', 'ok', D('bloch', 'bloch-judge', '去判定器里亲手找相位', '#blJdReveal,[data-bl-cand]'), ['judge-sin', 'judge-icos', 'judge-sum', 'judge-equivalent', 'judge-mix']),
    P('c4-04', 'p37', '近自由电子近似', '弱周期势当微扰；自由电子的抛物线在布里渊区边界断开，张开宽度 2|Vₙ| 的禁带。', 'ok', D('bloch', 'bloch-nfe', '去调周期势看禁带', '#blNfV1,#blNfV2'), ['nfe-cond', 'nfe-gap', 'nfe-where', 'nfe-stand', 'nfe-v2']),
    P('c4-05', 'p38–39', '紧束缚近似', '原子轨道线性组合；一个原子能级变成 N 条能级的带。简单立方 s 带 E = εₛ − J₀ − 2J₁(cos k₁a + cos k₂a + cos k₃a)，带宽 12J₁。', 'ok', D('bloch', 'bloch-tb', '去把原子数从 1 拉到 200', '#blTbN,#blTbJ,#blTbK1,#blTbK2,#blTbK3,[data-bl-sc]'), ['tb-cond', 'tb-method', 'tb-levels', 'tb-gamma', 'tb-sc', 'tb-width', 'tb-p']),
    P('c4-06', 'p39', '两种近似的异同', '相同点：研究的都是单电子（非简并）问题；近自由电子对应简单金属，紧束缚对应过渡金属的内层电子。', 'ok', D('bloch', 'bloch-bridge', '去把周期势从弱拖到强', '#blBrV'), ['bridge-same', 'bridge-nfe-use', 'bridge-tb-use', 'bridge-ratio']),
    P('c4-07', 'p40', '能态密度与费米面', 'N(E) = lim(ΔE→0) ΔZ/ΔE；费米面是 k 空间中被电子占据和未被占据的态的分界面。', 'ok', D('bloch', 'bloch-dos', '去拖费米能级看 k 空间亮到哪里', '#blDsDim,#blDsEf,#blDsWin'), ['dos-def', 'dos-fermi', 'dos-free', 'dos-1d', 'dos-half']),
    P('c4-08', 'p40', '满带不导电', '电子转移受泡利原理限制，总效果与没有转移一样；外电场不能改变电子在满带中的分布。', 'ok', D('bloch', 'bloch-full', '去把带填满再加电场', '#blFlFill,#blFlField'), ['full-why', 'full-pauli', 'full-half']),
    P('c4-09', 'p41', '导带、价带、空带与禁带', '满带、价带、空带、导带、禁带的定义；禁带中不存在电子的态，宽度对导电性很重要。', 'ok', D('bloch', 'bloch-names', '去给三条带放电子看它们的名字', '[data-bl-band]'), ['names-full', 'names-gap', 'names-empty', 'names-valence', 'names-cond'])
  ] },
  { id: 'ch5', title: '第五章 · 半导体', range: 'p42–46', verified: true, phase: '第五期', points: [
    P('c5-01', 'p42', '导体的三种形式', '价带未满；价带是满带但与上面的空带交叠；价带未满且与空带交叠。', 'ok', D('semi', 'semi-solid-li', '去依次点锂、镁、钠', '[data-sm-solid],#smSolidEg,#smSolidT'), ['solid-li', 'solid-mg', 'solid-forms']),
    P('c5-02', 'p42–43', '绝缘体与半导体', '绝缘体禁带约 5~10 eV，半导体约 0.1~1.5 eV；T > 0 时电子被热激发到空带，留下空穴。', 'ok', D('semi', 'semi-solid-nacl', '去对比氯化钠和硅的禁带', '[data-sm-solid],#smSolidEg,#smSolidT'), ['solid-resist', 'solid-insulator', 'solid-semi', 'solid-thermal', 'solid-nacl']),
    P('c5-03', 'p44', '本征光吸收', 'ħω ≥ E_g 才被吸收；本征吸收限 λ₀ = 2πħc/E_g。', 'ok', D('semi', 'semi-absorb', '去拿不同波长的光打一打', '#smAbsMat,#smAbsLam'), ['abs-cond', 'abs-limit', 'abs-define', 'abs-silicon']),
    P('c5-04', 'p44–45', '直接带隙与间接带隙', 'GaAs、ZnSb：竖直跃迁，k 不变；Ge、Si：非竖直跃迁，需要声子提供动量。', 'ok', D('semi', 'semi-indirect', '去关掉声子看电子卡在哪', '#smIndMat,#smIndE,#smIndPhonon'), ['ind-direct', 'ind-why', 'ind-photon-k', 'ind-momentum', 'ind-energy']),
    P('c5-05', 'p45', '零带隙：α-Sn', '灰锡的带隙宽度为零；带隙的宽度和类别可用本征光吸收、电导率随温度的变化来测定。', 'ok', D('semi', 'semi-solid-sn', '去把禁带拖到 0', '[data-sm-solid],#smSolidEg'), ['solid-zero', 'solid-measure']),
    P('c5-06', 'p45', '复合发光', '本征光吸收的逆过程：导带底的电子跃迁到价带顶的空能级，发出能量约等于带隙的光子。', 'ok', D('semi', 'semi-emit', '去调带隙看 LED 换颜色', '#smEmEg,#smEmDirect,[data-sm-led]'), ['emit-reverse', 'emit-wavelength', 'emit-indirect']),
    P('c5-07', 'p46', '有效质量', 'm* = ħ²/(d²E/dk²)，由带边的曲率决定，是半导体的基本参量之一。', 'ok', D('semi', 'semi-mass', '去带底和带顶之间挪一挪', '#smMsMat,#smMsK,#smMsPush'), ['mass-def', 'mass-meaning', 'mass-top', 'mass-number', 'mass-gaas']),
    P('c5-08', 'p46', '施主、受主与 N 型、P 型', '施主提供带电子的能级，形成 N 型；受主提供空能级，价带电子被激发上去留下空穴，形成 P 型。', 'ok', D('semi', 'semi-dope', '去掺一点磷或硼，再调温度', '#smDoMat,#smDoDop,#smDoT,#smDoN'), ['dope-donor', 'dope-n', 'dope-acceptor', 'dope-why', 'dope-hydrogen', 'dope-ionization'])
  ] }
];

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATE_TEXT = { todo: '待上线', idle: '未开始', touched: '已动手', tried: '测过', done: '已掌握' };
export const allNotes = () => NOTES.flatMap((chapter) => chapter.points.map((note) => ({ ...note, chapter })));
export function notesProgressText() {
  const all = allNotes(), hand = all.filter((n) => ['touched', 'tried', 'done'].includes(noteStatus(n))).length;
  const live = all.filter((n) => n.status !== 'todo').length;
  return `已动手 ${hand} · 已掌握 ${all.filter((n) => noteStatus(n) === 'done').length} / ${live} 个已上线知识点`;
}
const latestResults = () => { try { return JSON.parse(localStorage.getItem(QUIZ_KEY) || '{}').latest || {}; } catch { return {}; } };
let touched = {};
let deps = { views: {}, goTo: () => {}, routeGo: () => {} };
let currentNote = null;
loadTouched(); // 导入时就读入：app.js 首屏渲染首页进度之前要有数据

function loadTouched() {
  try { touched = JSON.parse(localStorage.getItem(TOUCH_KEY) || '{}') || {}; } catch { touched = {}; }
}
export function noteStatus(note, latest = latestResults()) {
  if (note.status === 'todo') return 'todo';
  if (note.quiz.length && note.quiz.every((qid) => latest[qid]?.correct)) return 'done';
  if (note.quiz.some((qid) => latest[qid])) return 'tried';
  return touched[note.id] ? 'touched' : 'idle';
}
// 实验模块在用户真的动了手之后调用
export function labTouch(...ids) {
  const now = new Date().toISOString();
  if (!ids.some((id) => id && !touched[id])) return;
  ids.forEach((id) => { if (id && !touched[id]) touched[id] = now; });
  try { localStorage.setItem(TOUCH_KEY, JSON.stringify(touched)); } catch { /* 隐私模式静默 */ }
  window.dispatchEvent(new CustomEvent('notes-touch'));
}
// 云端进度合并回来：同一条取更新的时间
export function mergeRemoteTouched(remote) {
  let incoming = {};
  try { incoming = JSON.parse(remote || '{}') || {}; } catch { incoming = {}; }
  const merged = { ...incoming, ...touched };
  for (const [id, at] of Object.entries(incoming)) if (!touched[id] || String(at) > String(touched[id])) merged[id] = at;
  touched = merged;
  try { localStorage.setItem(TOUCH_KEY, JSON.stringify(touched)); } catch { /* 静默 */ }
}

function rowHtml(note, status) {
  const actions = status === 'todo'
    ? `<span class="note-phase">${esc(note.chapter.phase)}上线</span>`
    : `<button class="note-go" data-note-go="${note.id}">${note.demo ? esc(note.demo.label) : '去看看'}</button>
       ${note.quiz.length ? `<button class="note-quiz" data-note-quiz="${note.id}">测一测</button>` : '<span class="note-phase">题目待上线</span>'}`;
  return `<div class="note-row" data-note-row="${note.id}" data-status="${status}">
    <span class="note-page">${esc(note.page)}</span>
    <div class="note-body"><b>${esc(note.title)}${note.status === 'part' ? '<i class="note-part">还会加深</i>' : ''}</b><span>${esc(note.brief)}</span></div>
    <span class="note-state">${STATE_TEXT[status]}</span>
    <div class="note-actions">${actions}</div></div>`;
}
// 章节折叠：手机上五个章节默认收起，桌面端默认全开；用户手动开合后跨重渲染保留
let openChapters = null;
function chapterOpen() {
  if (!openChapters) {
    openChapters = new Set(matchMedia('(max-width: 900px)').matches ? [] : NOTES.map((c) => c.id));
  }
  return openChapters;
}
export function renderNotesMap() {
  const host = document.getElementById('notesHost');
  if (!host) return;
  const all = allNotes(), count = (s) => all.filter((n) => noteStatus(n) === s).length;
  const live = all.filter((n) => n.status !== 'todo').length;
  document.getElementById('notesStats').innerHTML = `
    <div><b>${all.length}</b><span>个知识点</span></div><div><b>${live}</b><span>个已上线</span></div>
    <div><b>${count('touched') + count('tried') + count('done')}</b><span>个动手过</span></div><div><b>${count('done')}</b><span>个已掌握</span></div>`;
  host.innerHTML = NOTES.map((ch) => {
    const pts = ch.points.map((p) => ({ ...p, chapter: ch })), on = pts.filter((p) => p.status !== 'todo'); // 挂上章节：行里要显示第几期上线
    const st = (p) => noteStatus(p);
    const hand = on.filter((p) => ['touched', 'tried', 'done'].includes(st(p))).length;
    const done = on.filter((p) => st(p) === 'done').length;
    return `<details class="notes-chapter panel" data-chapter="${ch.id}"${chapterOpen().has(ch.id) ? ' open' : ''}>
      <summary class="notes-head"><h3>${esc(ch.title)}</h3><span class="notes-range">${esc(ch.range)}${ch.verified ? '' : ' · 页码待校对'}</span>
        <span class="notes-progress">${on.length ? `动手 ${hand}/${on.length} · 掌握 ${done}/${on.length}` : '全部待上线'}</span></summary>
      <div class="notes-list">${pts.map((p) => rowHtml(p, st(p))).join('')}</div></details>`;
  }).join('');
}
export function openNoteQuiz(id) {
  const note = allNotes().find((n) => n.id === id);
  if (!note) return;
  currentNote = id;
  document.getElementById('notesQuizTitle').textContent = '测一测 · ' + note.title;
  document.getElementById('notesQuizMeta').textContent = `${note.chapter.title} · 笔记 ${note.page} · ${note.quiz.length} 道题`;
  document.getElementById('notesQuizPanel').classList.add('has-note');
  document.querySelectorAll('[data-note-row]').forEach((r) => r.classList.toggle('current', r.dataset.noteRow === id));
  renderQuiz(document.getElementById('notesQuizHost'), questionsById(note.quiz), document.getElementById('notesQuizState'), (act) => deps.routeGo(act));
  if (window.matchMedia('(max-width: 1180px)').matches) document.getElementById('notesQuizPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function goDemo(note) {
  if (!note?.demo) return;
  deps.goTo(note.demo.view);
  if (note.demo.act) deps.routeGo(note.demo.act);
}
// 「已动手」只认真实操作：在对应实验页的控件或画布上动过。题目按钮、帮助、抽屉里的操作不算
function onInteract(e) {
  const el = e.target.closest?.('input, select, textarea, button, canvas, summary');
  if (!el || el.closest('.quiz-block, .quiz-drawer, #notesQuizHost, .help-overlay, .ai-drawer')) return;
  const section = el.closest('.page-section');
  const view = section && Object.keys(deps.views).find((k) => deps.views[k].section === section.id);
  if (!view) return;
  const ids = allNotes().filter((n) => n.demo && n.demo.view === view && (!n.demo.touch || el.closest(n.demo.touch))).map((n) => n.id);
  labTouch(...ids);
}
export function initNotesMap({ views, goTo, routeGo }) {
  deps = { views, goTo, routeGo };
  loadTouched();
  document.getElementById('notesHost')?.addEventListener('click', (ev) => {
    const go = ev.target.closest('[data-note-go]');
    if (go) { goDemo(allNotes().find((n) => n.id === go.dataset.noteGo)); return; }
    const quiz = ev.target.closest('[data-note-quiz]');
    if (quiz) openNoteQuiz(quiz.dataset.noteQuiz);
  });
  // <details> 的 toggle 事件不冒泡，用捕获阶段记录开合状态
  document.getElementById('notesHost')?.addEventListener('toggle', (ev) => {
    const d = ev.target;
    if (!d?.matches?.('.notes-chapter')) return;
    const set = chapterOpen();
    if (d.open) set.add(d.dataset.chapter); else set.delete(d.dataset.chapter);
  }, true);
  matchMedia('(max-width: 900px)').addEventListener('change', (e) => {
    openChapters = new Set(e.matches ? [] : NOTES.map((c) => c.id));
    renderNotesMap();
  });
  ['input', 'change', 'click'].forEach((type) => document.addEventListener(type, onInteract));
  document.addEventListener('pointerup', (e) => { if (e.target.tagName === 'CANVAS') onInteract(e); });
  window.addEventListener('quiz-answer', renderNotesMap);
  window.addEventListener('notes-touch', renderNotesMap);
  window.addEventListener('notes-remote', (e) => { mergeRemoteTouched(e.detail); renderNotesMap(); });
}
export function touchState() { return JSON.stringify(touched); }
