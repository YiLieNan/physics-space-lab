// quiz.js —— 预测-判题微闭环：先预测，再操作，答错时告诉学习者去哪个视图验证什么。
// 判题结果只存本机 localStorage（physics-space-quiz-v1），学习记录页按"概念"聚合掌握度。
// 设计红线：解释必须对应真实模型行为（与 crystal-model.js / docs/物理模型校验.md 一致），AI 不参与判题。

const $ = (selector) => document.querySelector(selector);
const STORE_KEY = 'physics-space-quiz-v1';

// ---------- 题库（concept 用于学习记录聚合；explain 必须与本地模型行为一致） ----------
export const QUESTIONS = {
  lattice: [
    {
      qid: 'lat-recip-type', concept: '倒格子对偶',
      prompt: '保持 a 不变，把结构从 BCC 切换为 FCC，它的倒格子类型会？',
      go: { act: 'reciprocal', label: '去「倒格子」模式看' },
      options: [
        { label: '从 FCC 变为 BCC', correct: true, explain: '正确。倒格子由原胞基矢的叉乘关系决定：BCC 与 FCC 互为倒格子，SC 的倒格子仍是 SC。去「倒格子」模式看标签随结构切换。' },
        { label: '变为 SC', correct: false, explain: '只有 BCC ↔ FCC 这一对互为对偶；SC 的倒格子仍是 SC，不会牵连其它结构。' },
        { label: '保持 FCC 不变', correct: false, explain: '正格子换了，原胞基矢就换了，倒格子一般会跟着变。去「倒格子」模式切换结构验证一下。' }
      ]
    },
    {
      qid: 'lat-coordination', concept: '配位数',
      prompt: '把结构从 SC 换到 BCC，中心原子的最近邻个数会？',
      go: { act: 'neighbors', label: '去「最近邻」数连线' },
      options: [
        { label: '6 → 8', correct: true, explain: '正确。SC 的最近邻沿立方边（2r = a）共 6 个；BCC 的最近邻沿体对角线（4r = √3a）共 8 个。去「最近邻」模式数连线核对。' },
        { label: '6 → 6', correct: false, explain: '配位数随结构改变：SC 是 6、BCC 是 8、FCC 是 12。用「最近邻」模式分别数一遍。' },
        { label: '6 → 12', correct: false, explain: '12 是 FCC 的配位数（面对角线 4r = √2a）；BCC 是 8。两种结构都切到「最近邻」模式对比。' }
      ]
    },
    {
      qid: 'lat-fcc-stack', concept: '堆叠层序',
      prompt: 'FCC 沿 [111] 方向逐层堆叠，层位序列是？',
      go: { act: 'stacking', label: '去「分层堆叠」看三色层' },
      options: [
        { label: 'ABCABC', correct: true, explain: '正确。三角密排层有两大类凹坑，B、C 各占一种，第四层回到 A。去「分层堆叠」看 A/B/C 三种颜色。' },
        { label: 'ABAB', correct: false, explain: 'ABAB 是 BCC 沿 [001] 的方形层错位（而且不是 HCP 的六角密排 AB）；FCC 是三角密排层的 ABC。' },
        { label: 'AAAA', correct: false, explain: 'AAAA 是 SC 沿 [001]——上下层完全对齐。FCC 的 B、C 层落在两种不同的三角凹坑里。' }
      ]
    },
    {
      qid: 'lat-dual-scale', concept: '正倒空间联动',
      prompt: '在双空间视图把 a 从 1.2 调大到 2.4 nm，右侧倒空间的画面会？',
      go: { act: 'compare', label: '去「双空间」拖 a 验证' },
      options: [
        { label: '更紧（点距变小）', correct: true, explain: '正确。|b| ∝ 1/a：正空间晶格越大，倒格子尺度越小——这就是"倒"字的含义。拖动 a 滑块看两侧反向变化。' },
        { label: '更宽（点距变大）', correct: false, explain: '恰好相反：正空间变宽，倒空间变紧。去「双空间」拖动 a 滑块，两侧是反向的。' },
        { label: '不变', correct: false, explain: '倒格子基矢按 2π/a 缩放，a 变了画面一定变。事实卡里的"常规倒晶胞边长"也会同步减半。' }
      ]
    },
    {
      qid: 'lat-systems', concept: '晶系与布拉维',
      prompt: '晶体学把所有晶体划分为七大晶系，划分的依据是？',
      options: [
        { label: '晶胞的对称性（特征对称轴）', correct: true, explain: '正确。七个晶系按特征对称轴划分：立方 4 条三次轴、六方 1 条六次轴、四方 1 条四次轴……对称性决定了晶胞参数的约束关系。' },
        { label: '晶胞的体积大小', correct: false, explain: '体积与晶系无关——同一体积可以有完全不同的对称性。' },
        { label: '原子种类与数目', correct: false, explain: '晶系只看点阵的对称性，与晶胞里有什么原子无关。' }
      ]
    },
    {
      qid: 'lat-bravais', concept: '晶系与布拉维',
      prompt: '14 种布拉维格子中，立方晶系包含哪几种？',
      options: [
        { label: 'P、I、F', correct: true, explain: '正确。立方晶系有简单立方 P、体心立方 I、面心立方 F 三种——晶格页的 SC/BCC/FCC 正好一一对应。' },
        { label: 'P、C', correct: false, explain: 'P 和 C 是单斜晶系的两种。C（底心）在立方对称性中不可能存在。' },
        { label: 'P、I、F、C', correct: false, explain: '立方晶系只有 3 种：P/I/F。C（底心）破坏了立方对称性。' }
      ]
    },
    {
      qid: 'lat-cscl-lattice', concept: '晶系与布拉维',
      prompt: 'CsCl 结构（角点 Cl⁻ + 体心 Cs⁺）的布拉维格子是？',
      options: [
        { label: '简单立方 P——基元含两种离子', correct: true, explain: '正确。体心与角点是不同离子，不是同一套点阵的平移——布拉维格子是简单立方，基元 = Cl⁻ + Cs⁺。"体心"要求两端是同种原子。' },
        { label: '体心立方 I', correct: false, explain: '体心格子要求体心与角点是同种原子（如 BCC 金属）。CsCl 中是两种不同离子，只能算简单格子 + 双原子基元。' },
        { label: '面心立方 F', correct: false, explain: 'CsCl 与 FCC 无关——把 F 的四个面心换成体心才是 BCC，而 CsCl 连体心格子都不是。' }
      ]
    }
    ,
    {
      qid: 'lat-basis', concept: '布拉菲格子与基元',
      prompt: 'NaCl 晶体可以看成「一套面心立方格子 + 基元」。这个基元是什么？',
      go: { act: 'real', label: '去晶胞视图选 NaCl 看双色原子' },
      options: [
        { label: '一个 Na⁺ 加一个 Cl⁻', correct: true, explain: '正确。格点只标记重复的位置，每个格点上挂着的内容叫基元。NaCl 的格点是 FCC，每个格点上挂着一个离子对。去晶胞视图选 NaCl：青色和琥珀色两套点就是两个子格。' },
        { label: '整个晶胞里的 4 个 Na⁺ 和 4 个 Cl⁻', correct: false, explain: '晶胞不是基元：FCC 的晶胞里有 4 个格点，每个格点上的基元只是一个离子对，不是整个晶胞。' },
        { label: '只有一个 Cl⁻', correct: false, explain: '只有 Cl⁻ 就成了纯氯的 FCC 点阵。两种离子一起随格点平移才是 NaCl。' }
      ]
    }
    ,
    {
      qid: 'lat-simple-complex', concept: '简单晶格与复式晶格',
      prompt: '由同一种元素组成的晶体，一定是简单晶格吗？',
      go: { act: 'real', label: '去选金刚石 C 看两个子格' },
      options: [
        { label: '不一定：金刚石全是碳原子，却是两套 FCC 子格套在一起，属于复式格子', correct: true, explain: '正确。简单格子要求所有原子在化学、物理和几何环境上完全相同（只靠平移就能互相重合）。金刚石里的碳分两类格位，只靠平移重合不了，所以是复式格子；HCP 也是这样。反过来才一定成立：简单格子必须由同种元素组成。' },
        { label: '一定是：同种原子就是简单格子', correct: false, explain: '同种元素也可能是复式格子——金刚石、HCP 都是例子。只成立的是反过来那句：简单格子必须由同种元素组成。' },
        { label: '一定是：同种元素的晶体都是面心立方', correct: false, explain: '同种元素可以结晶成 SC、BCC、FCC、HCP、金刚石等多种结构，和它是不是简单格子无关。' }
      ]
    }
    ,
    {
      qid: 'lat-dual-def', concept: '倒格子基矢',
      prompt: '倒格子基矢 b₁、b₂、b₃ 由正格子原胞基矢 a₁、a₂、a₃ 定义，它们必须满足的关系是？',
      go: { act: 'reciprocal', label: '去倒格子视图看公式卡' },
      options: [
        { label: 'aᵢ · bⱼ = 2πδᵢⱼ：自己和自己的点乘得 2π，和别人的点乘得 0', correct: true, explain: '正确。b₁ 垂直于 a₂、a₃ 所在的平面，长度使 a₁·b₁ = 2π。这样一来，格矢 R 与倒格矢 G 的点乘自动是 2π 的整数倍。' },
        { label: 'aᵢ · bⱼ = δᵢⱼ（不带 2π）', correct: false, explain: '这门课和本站都用 2π 约定：点乘得 2π。晶体学里另有不带 2π 的约定，两套不能混用。' },
        { label: 'aᵢ · bⱼ = 2π，对任意 i、j 都成立', correct: false, explain: '只有 i = j 时是 2π；i ≠ j 时两个矢量互相垂直，点乘为 0。' }
      ]
    },
    {
      qid: 'lat-recip-b', concept: '倒格子基矢', type: 'numeric',
      prompt: '简单立方晶格常数 a = 0.30 nm。倒格子基矢的长度 |b₁| = 2π/a，等于多少？（单位 nm⁻¹，保留两位小数）',
      answer: 2 * Math.PI / 0.3, tol: 0.03, unit: 'nm⁻¹',
      go: { act: 'reciprocal', label: '去倒格子视图对照 |b₁| 读数' },
      explain: '对。|b₁| = 2π/0.30 ≈ 20.94 nm⁻¹。把晶格页的 a 滑块拖到 0.3 nm，右上角的 |b₁| 读数就是它。',
      retry: '把 a = 0.30 代入 2π/a，注意单位是 nm⁻¹。'
    },
    {
      qid: 'lat-rg', concept: '正倒格子关系',
      prompt: '任意格矢 R 与任意倒格矢 G 的点积 R·G 等于？',
      go: { act: 'reciprocal', label: '去倒格子视图看格点上的指数' },
      options: [
        { label: '2π 乘以一个整数', correct: true, explain: '正确。R = l₁a₁+l₂a₂+l₃a₃，G = h₁b₁+h₂b₂+h₃b₃，代入 aᵢ·bⱼ = 2πδᵢⱼ 得 R·G = 2π(l₁h₁+l₂h₂+l₃h₃)。' },
        { label: '恒等于 0', correct: false, explain: '只有下标完全错开时才为 0；一般情况下是 2π 的整数倍。' },
        { label: '等于正格子原胞体积 Ω', correct: false, explain: '原胞体积 Ω 出现在倒格子基矢定义的分母上，它不是 R·G 的值。' }
      ]
    },
    {
      qid: 'lat-g-plane', concept: '正倒格子关系',
      prompt: '倒格矢 G(hkl) 与同指数的晶面族 (hkl) 是什么关系？',
      go: { act: 'reciprocal', label: '去倒格子视图看带指数的倒格点' },
      options: [
        { label: 'G 垂直于这族晶面，长度 |G| = 2π/d（d 是面间距）', correct: true, explain: '正确。倒格矢的方向就是晶面的法线方向，长度与面间距成反比：面间距越小，倒格矢越长——这就是「倒」字的来历。' },
        { label: 'G 平行于晶面，长度等于面间距 d', correct: false, explain: '方向恰好相反：G 沿法线方向，不躺在晶面里。' },
        { label: 'G 与晶面成 45°，长度等于 1/d', correct: false, explain: '没有 45° 这回事：倒格矢垂直于晶面，长度是 2π/d。' }
      ]
    }
  ],
  exponential: [
    {
      qid: 'exp-lambda', concept: '指数衰减',
      prompt: '增大衰减系数 λ⁻¹，曲线 e^(−x/λ) 会？',
      go: { act: 'exp-controls', label: '去调 λ⁻¹ 滑块' },
      options: [
        { label: '衰减得更快', correct: true, explain: '正确。λ⁻¹ 越大，同样的 x 衰减掉越多。把滑块拉到两端，对比 x = 1 处曲线的高度。' },
        { label: '衰减得更慢', correct: false, explain: '慢衰减对应小的 λ⁻¹（长的 λ）。到参数实验台把滑块从 0.1 拉到 1.4 对比。' },
        { label: '不变', correct: false, explain: 'λ⁻¹ 就是指数上的系数，它直接决定衰减速度。拖动滑块看曲线立刻变形。' }
      ]
    },
    {
      qid: 'exp-omega', concept: '复指数旋转',
      prompt: '增大旋转频率 ω，复平面上的点会？',
      go: { act: 'exp-controls', label: '去调 ω 滑块' },
      options: [
        { label: '转得更快', correct: true, explain: '正确。e^(iωt) 的角速度就是 ω，模长由衰减单独决定。调 ω 看点转圈变快、半径不变。' },
        { label: '转得更慢', correct: false, explain: '反了——ω 是角速度本身。把 ω 从 0.2 拉到 2.5，点明显转快。' },
        { label: '半径变大', correct: false, explain: '半径（模长）只由衰减 e^(−x/λ) 决定；ω 只管转多快。调 ω 时盯住虚线圆的半径。' }
      ]
    },
    {
      qid: 'exp-half', concept: '指数衰减',
      prompt: 'λ 不变、x 加倍，e^(−x/λ) 的值变为原来的？',
      options: [
        { label: '平方（原值 × 原值）', correct: true, explain: '正确。e^(−2x/λ) = e^(−x/λ) × e^(−x/λ) = 原值的平方——指数的"自乘"特性是衰减的核心。' },
        { label: '衰减得更慢', correct: false, explain: '慢衰减对应小的 λ⁻¹（长的 λ）。到参数实验台把滑块从 0.1 拉到 1.4 对比。' },
        { label: '不变', correct: false, explain: 'λ⁻¹ 就是指数上的系数，它直接决定衰减速度。拖动滑块看曲线立刻变形。' }
      ]
    }
  ],
  ft: [
    {
      qid: 'ft-recipe', concept: '傅里叶变换',
      prompt: '把两个不同频率的纯音叠加成一个波，它的傅里叶变换会给出什么？',
      go: { act: 'ft-act1', label: '去配方台开关成分看' },
      options: [
        { label: '两根配方柱——每个频率一根', correct: true, explain: '正确。FT 读出的就是配方表：每个纯音频率一根柱，柱高=幅度。波形再复杂，配方表也只是几根柱。' },
        { label: '一根更粗的柱', correct: false, explain: '频率不同就是不同的成分，配方表按频率分列，不会合并。去配方台把两个成分都打开看看。' },
        { label: '什么都没有', correct: false, explain: 'FT 对任何波都有输出——它就是这份波的配方表。' }
      ]
    },
    {
      qid: 'ft-winding', concept: '傅里叶变换',
      prompt: '把信号绕到圆上，当缠绕频率恰好等于信号里的纯音频率时，缠绕图的质心会？',
      go: { act: 'ft-wind', label: '去缠绕机上匹配一次' },
      options: [
        { label: '飞离圆心——这就是"峰"', correct: true, explain: '正确。频率匹配时所有点转到同一侧，质心被拉出圆心。FT 就是问每个频率"你含不含我"，质心距离就是回答。' },
        { label: '缩在圆心', correct: false, explain: '不匹配时质心才缩在圆心（各方向互相抵消）。去缠绕机上把 f 转到匹配点试试。' },
        { label: '绕着圆心匀速转圈', correct: false, explain: '质心是所有点的平均位置——匹配时被整体拉向一侧，不会转圈。' }
      ]
    },
    {
      qid: 'ft-size', concept: '傅里叶变换',
      prompt: '原子数 N 变小（晶体变小），倒空间的峰会？',
      go: { act: 'ft-small', label: '去把 N 调小看峰宽' },
      options: [
        { label: '变宽——峰宽 ∝ 1/N', correct: true, explain: '正确。有限长链的峰宽约 4π/(Na)：晶粒越小，衍射峰越宽。这是 XRD 测晶粒大小的原理。' },
        { label: '变窄变尖', correct: false, explain: '反了——N 越大峰越尖，N→∞ 才回到理想 δ。无限晶体的完美周期性在现实中不存在。' },
        { label: '峰的位置移动', correct: false, explain: '峰位只由周期 a 决定（2π/a 的整数倍），N 只影响峰的宽窄。' }
      ]
    },
    {
      qid: 'lat-bz', concept: '布里渊区',
      prompt: '倒空间里的「第一布里渊区」到底是什么？',
      go: { act: 'reciprocal', label: '去倒格子视图打开它' },
      options: [
        { label: '倒格子的 Wigner–Seitz 原胞', correct: true, explain: '正确。围绕 Γ 点、由最近邻倒格点中垂面围成的最小区域——k 空间里每个点都唯一归属它，是能带论的舞台。晶格页打开「第一布里渊区」开关即可看到。' },
        { label: '正格子的最小重复单元', correct: false, explain: '那是正空间的原胞（Wigner–Seitz 原胞）。布里渊区是它在倒空间的对应物——对倒格子做 WS 构造。' },
        { label: '衍射最强的球面', correct: false, explain: '混淆了：布里渊区边界确实与布拉格反射条件相关，但它本身是 k 空间中的多面体区域，不是球面。' }
      ]
    },
    {
      qid: 'lat-bz-shape', concept: '布里渊区',
      prompt: 'BCC 晶体（如铁）的第一布里渊区是什么形状？',
      go: { act: 'reciprocal', label: '去倒格子视图选 BCC 打开它' },
      options: [
        { label: '菱形十二面体（12 个面）', correct: true, explain: '正确。BCC 的倒格子是 FCC，第一布里渊区是倒格子的 Wigner–Seitz 胞——FCC 的 WS 胞是菱形十二面体：12 个菱形面、14 个顶点、24 条棱。到晶格页「倒格子」视图选 BCC，打开「第一布里渊区」核对棱线。' },
        { label: '截角八面体（14 个面）', correct: false, explain: '截角八面体是 FCC 晶体的第一布里渊区（FCC 的倒格子是 BCC）。BCC 的倒格子是 FCC，它的 WS 胞是菱形十二面体。' },
        { label: '立方体', correct: false, explain: '立方体是 SC 的第一布里渊区。BCC 的倒格子是 FCC，WS 胞要复杂一级。' }
      ]
    },
    {
      qid: 'ft-scaling', concept: '傅里叶变换',
      prompt: '原子间距 a 变大，倒空间的峰间距会？',
      options: [
        { label: '变小（峰靠得更近）', correct: true, explain: '正确。峰间距 = 2π/a：正空间拉长，倒空间压缩。这与晶格页"a 增大 → |b| 变小"是同一件事的数学根源。' },
        { label: '变大', correct: false, explain: '尺度反变——a 在分母上。晶胞变大，对应的倒格峰间距变小。' },
        { label: '不变', correct: false, explain: 'a 只出现在分母 2π/a 里，峰间距必然随之变化。' }
      ]
    },
    {
      qid: 'ft-window', concept: '傅里叶变换',
      prompt: '只截取波的一小段做傅里叶变换，频谱峰会？',
      options: [
        { label: '展宽——段越短，频率越测不准', correct: true, explain: '正确。频率分辨率 ∝ 1/段长：截得越短，一个频率与邻近频率越难区分。这就是"不确定性原理"的波动版本。' },
        { label: '变得更尖锐', correct: false, explain: '反了——段越长分辨率越高。短截损失频率信息，峰反而变宽。' },
        { label: '不受影响', correct: false, explain: '截断相当于乘了一个方窗，方窗的变换是 sinc——会在每个真实峰上叠加展宽。' }
      ]
    }
  ],
  diff: [
    {
      qid: 'diff-bragg', concept: '布拉格衍射',
      prompt: '布拉格定律 nλ = 2d·sinθ 里的 d 指的是？',
      go: { act: 'diff-bragg', label: '去衍射页看几何' },
      options: [
        { label: '相邻平行晶面的间距', correct: true, explain: '正确。d 是晶面族中相邻两面的间距（立方晶系 d = a/√(h²+k²+l²)）。光程差 2d·sinθ 来自两层晶面反射波的路径差。' },
        { label: '晶格常数 a', correct: false, explain: 'a 与 d 不同——d 取决于具体的 (hkl) 晶面族，比如 (100) 的 d = a，(111) 的 d = a/√3。' },
        { label: '原子半径', correct: false, explain: '原子半径决定堆积，不决定衍射角；衍射角由晶面间距决定。' }
      ]
    },
    {
      qid: 'diff-extinct', concept: '结构因子与消光',
      prompt: 'FCC 晶体（如铜）的 (100) 晶面，会出现在衍射谱里吗？',
      go: { act: 'diff-spec', label: '去谱里验证 (100) 缺席' },
      options: [
        { label: '不会——结构因子为零（消光）', correct: true, explain: '正确。FCC 中面心原子与顶点原子的散射波在 (100) 方向恰好相消：F = 1 + e^{iπ}·2 = 0。消光规律是鉴别结构的指纹。' },
        { label: '会，而且是最强的峰', correct: false, explain: '(110) 在 BCC 里才是强峰。FCC 的 (100) 因面心原子的贡献恰好相消而消光。' },
        { label: '只在 λ 很大时出现', correct: false, explain: '消光与 λ 无关——它由晶胞内原子的相位关系决定，对所有波长都成立。' }
      ]
    },
    {
      qid: 'diff-shift', concept: '布拉格衍射',
      prompt: '晶格常数 a 变大（如热膨胀），各衍射峰的 2θ 会？',
      go: { act: 'diff-thermal', label: '去调 a 看峰移动' },
      options: [
        { label: '变小（向低角方向移动）', correct: true, explain: '正确。d 变大 → sinθ = λ/2d 变小 → 2θ 变小。这就是测晶格常数的衍射法：从峰位反推 d。' },
        { label: '变大（向高角移动）', correct: false, explain: '反了——d 在分母上。晶胞变大，对应的衍射角变小。' },
        { label: '峰消失', correct: false, explain: '峰不会消失，只是位置移动。消光才让峰消失（结构因子为零）。' }
      ]
    },
    {
      qid: 'diff-lambda', concept: '布拉格衍射',
      prompt: '换用波长更长的 X 射线（λ 变大），各衍射峰的 2θ 会？',
      options: [
        { label: '变大（向高角移动）', correct: true, explain: '正确。sinθ = λ/2d：λ 在分子上，λ 变大则 θ 变大。这就是为什么铜靶和钼靶的衍射谱峰位不同。' },
        { label: '变小', correct: false, explain: '反了——λ 在分子上。λ 变大，sinθ 变大，2θ 变大。' },
        { label: '峰消失', correct: false, explain: '峰不会因波长变化而消失——布拉格条件总能在某个 2θ 满足（只要 2d > λ）。' }
      ]
    },
    {
      qid: 'diff-fingerprint', concept: '结构因子与消光',
      prompt: '两种晶体的晶格常数相同，如何从衍射谱区分它们？',
      options: [
        { label: '看哪些峰缺席（消光规律是结构指纹）', correct: true, explain: '正确。峰位由 d 决定，但峰的缺席由结构因子决定——BCC 缺 (100)、FCC 缺 (110)、金刚石再缺 (200)……消光规律就是结构的指纹。' },
        { label: '看最强峰的高度', correct: false, explain: '峰高受多重性、温度、样品制备等多因素影响，不如"哪些峰缺席"可靠。' },
        { label: '无法区分', correct: false, explain: '恰恰相反——消光规律使每种结构都有独一无二的衍射"指纹"，这正是 XRD 鉴别的原理。' }
      ]
    },
  ],
  formula: [
    {
      qid: 'fourier-n', concept: '傅里叶合成',
      prompt: '增大谐波数 N，合成波形与目标方波的关系会？',
      go: { act: 'formula-n', label: '去拉大 N 看边缘' },
      options: [
        { label: '更接近方波，但边缘 ~9% 过冲永不消失', correct: true, explain: '正确。谐波越多整体越方，但跳跃处始终有约 9% 的过冲振荡——吉布斯现象，加谐波只能把它压窄，压不掉。' },
        { label: 'N 足够大就变成完美方波', correct: false, explain: '差一点：形状无限逼近，但跳跃边缘的过冲不会消失（吉布斯现象），只是振荡被压得越来越窄。' },
        { label: '越来越像三角波', correct: false, explain: '三角波是另一种目标——那需要 1/n² 系数。合成方波用的是 1/n 的奇次谐波。' }
      ]
    },
    {
      qid: 'fourier-odd', concept: '傅里叶合成',
      prompt: '对称方波的傅里叶级数包含哪些成分？',
      go: { act: 'formula-n', label: '去数一数谐波' },
      options: [
        { label: '只含奇次谐波（1、3、5…），幅度按 1/n 衰减', correct: true, explain: '正确。对称方波的正负半周互相抵消偶次项：S = (4/π)[sin x + sin 3x/3 + sin 5x/5 + …]。' },
        { label: '奇偶次谐波都有', correct: false, explain: '偶次谐波在对称方波里系数为零。把 N 滑到 6、8 档对比——偶数次不改变波形。' },
        { label: '只含偶次谐波', correct: false, explain: '偶次不行：2 次谐波在半个周期后是反相的，与方波形状矛盾。' }
      ]
    }
  ],
  band: [
    {
      qid: 'band-width', concept: '能带宽度',
      prompt: '原子间距变大（交叠积分 t 变小），能带宽度会？',
      go: { act: 'band-controls', label: '去调 t 滑块验证' },
      options: [
        { label: '变窄，趋于孤立原子的分立能级', correct: true, explain: '正确。带宽 W = 4t；t 来自相邻原子轨道的交叠——距离拉远交叠变小，能带塌缩回原子的一个能级。' },
        { label: '变宽', correct: false, explain: '反了：交叠越强带越宽。原子挤在一起 t 才大；拉开时能带变窄。' },
        { label: '不变', correct: false, explain: 't 就是"相邻原子波函数交叠程度"的度量，它变了带宽一定变。调 t 滑块看曲线压扁。' }
      ]
    },
    {
      qid: 'band-fill', concept: '填充与导电',
      prompt: '每个原子贡献 2 个电子（计入自旋），这条一维能带会被？',
      go: { act: 'band-fill2', label: '去把电子数调到 2 看' },
      options: [
        { label: '恰好填满——满带不导电，是绝缘体', correct: true, explain: '正确。每个 k 态容纳 2 个电子（自旋向上/向下），2 电子/原子恰好填满整条带：没有空态可去，电流为零。' },
        { label: '半填——是金属', correct: false, explain: '半填对应每原子 1 个电子。2 电子/原子时状态数（每原子 2 个）正好用完。' },
        { label: '只填了一小部分', correct: false, explain: '能带的状态数 = 2×原子数，2 电子/原子恰好 100% 填满。把"电子数"滑块拉到 2 看填充条。' }
      ]
    },
    {
      qid: 'band-metal', concept: '填充与导电',
      prompt: '每个原子贡献 1 个电子时，费米能级在哪里？这种晶体是？',
      go: { act: 'band-fill1', label: '去把电子数调到 1 看' },
      options: [
        { label: '带中央——能带半满，是金属', correct: true, explain: '正确。半满意味着费米能级附近有大量空态，电子稍微获得能量即可移动——这就是金属。' },
        { label: '在带底——是绝缘体', correct: false, explain: '带底是最低能量，电子先从这里填起；1 电子/原子会一直填到带中央才停下。' },
        { label: '在带顶以上——不导电', correct: false, explain: '费米能级只会在被填充的最高处：半满时在带中央，不会凭空跑到带外。' }
      ]
    },
    {
      qid: 'band-t0', concept: '能带宽度',
      prompt: '原子间距拉到很远（交叠积分 t → 0），能带会？',
      options: [
        { label: '塌缩成分立能级', correct: true, explain: '正确。能带来自原子轨道的交叠——交叠为零时，N 个原子各有一条完全相同的分立能级，不展宽成带。' },
        { label: '变得更宽', correct: false, explain: '反了——带宽 = 4t，t → 0 则带宽 → 0。能带的宽窄由交叠强弱决定。' },
        { label: '不变', correct: false, explain: 't 直接出现在带宽公式 W = 4t 中，t 变了带宽必然变。' }
      ]
    },
    {
      qid: 'band-empty', concept: '填充与导电',
      prompt: '一条完全空的能带，能导电吗？',
      options: [
        { label: '不能——没有电子可移动', correct: true, explain: '正确。导电需要载流子，空带里一个电子都没有。同时满带也不能导电（没有空态可去）——只有部分填充的带才能导电。' },
        { label: '能——空态多所以容易移动', correct: false, explain: '空态再多，没有电子也无法形成电流。导电需要"有电子 + 有空态"同时满足。' },
        { label: '取决于带宽', correct: false, explain: '导电性先看有没有载流子（填充），再看带宽——空带无电子，带宽再大也不导电。' }
      ]
    }
  ],
  phonon: [
    {
      qid: 'phonon-boundary', concept: '群速度',
      prompt: '波数 k 逼近布里渊区边界 ±π/a 时，波包的群速度会？',
      go: { act: 'phonon-kmax', label: '去把 k 拉到边界看' },
      options: [
        { label: '趋于 0（驻波，不传播）', correct: true, explain: '正确。边界处相邻原子完全反相，反射波与入射波叠加成驻波，能量不再向前传——群速度 dω/dk = 0。' },
        { label: '越来越大', correct: false, explain: '恰恰相反：色散曲线在边界处是平的，斜率（群速度）趋于零。把 k 拉到边界看原子链——那是驻波。' },
        { label: '保持不变', correct: false, explain: '群速度 = 曲线斜率，而曲线在边界处明显变平。拖 k 滑块盯住 v_g 读数。' }
      ]
    },
    {
      qid: 'phonon-longwave', concept: '长波极限',
      prompt: 'k → 0（波长极长）时，色散曲线如何变化？',
      go: { act: 'phonon-k0', label: '去把 k 拉到 0 附近看' },
      options: [
        { label: 'ω ≈ 0 且近似直线', correct: true, explain: '正确。长波时相邻原子相位几乎相同，整条链像刚体一样整体运动，恢复力极小 → ω→0；曲线在原点的斜率就是声速。' },
        { label: 'ω 趋于最大值', correct: false, explain: '最大频率在布里渊区边界（相邻原子反相、弹簧拉伸最狠）。k=0 是"整链一起动"，几乎不需要恢复力。' },
        { label: '曲线突然截止', correct: false, explain: '曲线在 k=0 平滑穿过零点并近似线性延伸，没有截止。把 k 滑到 0 附近看曲线形状。' }
      ]
    },
    {
      qid: 'phonon-mass', concept: '色散关系',
      prompt: '把原子质量 m 调大（劲度不变），最高频率 ω_max 会？',
      go: { act: 'phonon-controls', label: '去调 μ 滑块验证' },
      options: [
        { label: '变低（整条曲线压扁）', correct: true, explain: '正确。ω_max = 2√(K/m)：惯性越大、同样弹簧越拉不动，频率整体下降。调 μ 滑块看纵轴压缩、曲线形状不变。' },
        { label: '变高', correct: false, explain: '反了——质量在分母上。调大 μ 看 ω_max 读数往下掉。' },
        { label: '不变', correct: false, explain: 'ω_max = 2√(K/m) 直接依赖质量。调 μ 滑块，纵轴立刻缩放。' }
      ]
    },
    {
      qid: 'phonon-sound', concept: '长波极限',
      prompt: 'k → 0 的长波极限，原子链的运动对应什么物理图像？',
      options: [
        { label: '整条链同相运动——波速就是声速', correct: true, explain: '正确。波长极长时相邻原子几乎同相，恢复力极小，ω ≈ (√(K/m)a)·k——这正是声波。"声学支"因此得名。' },
        { label: '原子完全不动', correct: false, explain: 'k→0 时 ω→0 只是"振动无限慢"，位移并没有消失——把声子页的 k 滑到最左，原子链仍在整体缓慢摆动。' },
        { label: '相邻原子反相振动', correct: false, explain: '反相振动是短波（k→π/a）的图像。长波极限下波长远远大于原子间距，相邻原子几乎同相。' }
      ]
    },
    {
      qid: 'phonon-standing', concept: '群速度',
      prompt: 'k = ±π/a（布里渊区边界）时，原子链的运动图像是？',
      options: [
        { label: '驻波——各原子振幅固定，波不传播', correct: true, explain: '正确。相邻原子反相振动，入射波与布拉格反射波叠加成驻波，群速度 dω/dk = 0——能量不再向前传播，这正是能带底部驻波图像的种子。' },
        { label: '行波以声速传播', correct: false, explain: '那是 k→0 的长波图像。区边界处 ω(k) 曲线是平的，dω/dk = 0——群速度为零，波"停"在原地。' },
        { label: '相邻原子同相整体摆动', correct: false, explain: '同相摆动是长波极限。k = π/a 时相邻原子恰好反相，正是这点让波变成驻波。' }
      ]
    }
  ],
  latt: [
    {
      qid: 'latt-adiabatic', concept: '简谐近似', go: { act: 'latt-harm', label: '去看简谐近似的势阱' },
      prompt: '讨论晶格振动时，为什么可以把原子核的运动和电子的运动分开处理？',
      options: [
        { label: '原子核比电子重得多，电子云总能跟得上核的运动（绝热近似）', correct: true, explain: '正确。核一动，电子几乎立刻调整到新的状态，所以核感受到的是一个平均过的势场，可以单独拿出来算。' },
        { label: '因为原子核不带电', correct: false, explain: '原子核带正电，和电子之间有库仑作用。能分开处理靠的是质量悬殊带来的快慢之差。' },
        { label: '因为电子被冻结不动', correct: false, explain: '电子一直在动，只是动得足够快，总能跟上核。' }
      ]
    },
    {
      qid: 'latt-harmonic', concept: '简谐近似', go: { act: 'latt-harm', label: '去看抛物线和真实势能的差别' },
      prompt: '「简谐近似」指的是：',
      options: [
        { label: '原子在平衡位置附近做微小振动，势能只保留到位移的平方项 U ≈ U(x₀) + ½βx²', correct: true, explain: '正确。β = U″(x₀) 就是弹簧的劲度。振幅大了，三次以上的项就开始起作用（非简谐效应）。' },
        { label: '原子之间没有相互作用', correct: false, explain: '没有相互作用就没有恢复力，谈不上振动。' },
        { label: '所有原子以同一个振幅振动', correct: false, explain: '振幅由激发的能量决定；简谐近似说的是势能曲线的形状，不是振幅。' }
      ]
    },
    {
      qid: 'latt-quantum', concept: '简谐近似', type: 'numeric',
      prompt: '一个频率为 ω 的振动模式处在 n = 2 的能级上。它的能量是多少个 ħω？',
      answer: 2.5, tol: 0, unit: 'ħω',
      go: { act: 'latt-harm', label: '去势阱里看能级' },
      explain: '对。εₙ = (n + ½)ħω = 2.5 ħω。那半份是零点能，拿不走。',
      retry: 'εₙ = (n + ½)ħω，别忘了那半份零点能。'
    },
    {
      qid: 'latt-phonon', concept: '声子', go: { act: 'latt-harm', label: '去按一次「吸收一个声子」' },
      prompt: '格波的能量是量子化的，每一份能量量子叫作声子。一个声子的能量是：',
      options: [
        { label: 'ħω（ω 是这支格波的频率）', correct: true, explain: '正确。模式每升一个能级，能量多 ħω，相当于多一个声子。' },
        { label: 'ħq', correct: false, explain: 'ħq 是声子的准动量，不是能量。' },
        { label: '½ħω', correct: false, explain: '½ħω 是 n = 0 时的零点能；每多一个声子，能量增加 ħω。' }
      ]
    },
    {
      qid: 'latt-phase', concept: '两种波长', go: { act: 'latt-alias', label: '去两种波长里看相位差' },
      prompt: '一维单原子链中，波数为 q 的格波让相邻两个原子的相位差是多少？',
      options: [
        { label: 'aq', correct: true, explain: '正确。第 n 个原子的相位是 qna − ωt，相邻原子相差 qa。到 q = π/a 时相位差 180°，相邻原子完全反相。' },
        { label: '2π', correct: false, explain: '相位差 2π 等于没有差别，那是 q = 2π/a 时的情形。' },
        { label: 'q/2', correct: false, explain: '相邻原子相距 a，相位差是 qa，没有除以 2 这回事。' }
      ]
    },
    {
      qid: 'latt-lambda', concept: '两种波长', type: 'numeric',
      prompt: '一维单原子链上有一列格波，q = π/2a。它的波长是多少个 a？',
      answer: 4, tol: 0, unit: 'a',
      go: { act: 'latt-alias', label: '去看 λ = 4a 的格波' },
      explain: '对。λ = 2π/q = 2π/(π/2a) = 4a，也就是 4 个原子间距。',
      retry: 'λ = 2π/q，把 q = π/(2a) 代进去。'
    },
    {
      qid: 'latt-alias', concept: '两种波长', go: { act: 'latt-alias-only', label: '去把曲线藏起来，只看原子' },
      prompt: '同一列格波，既可以说它 q = π/2a、波长 4a，也可以说它 q′ = 5π/2a、波长 4a/5。为什么两种说法都对？',
      options: [
        { label: '原子只处在 na 这些位置上，q 和 q + 2π/a 在这些位置给出的位移完全相同', correct: true, explain: '正确。原子之间的连续曲线只是画出来的，能观测的只有原子上的位移。所以 q 只需要取第一布里渊区 −π/a < q ≤ π/a。' },
        { label: '因为原子的质量有两种', correct: false, explain: '这是单原子链，所有原子相同。两种说法等价，是因为原子的位置是离散的。' },
        { label: '因为波在传播过程中波长变短了', correct: false, explain: '波没有变。只是在原子上「取样」时，波长 4a 和 4a/5 的两列波给出同一组位移。' }
      ]
    },
    {
      qid: 'latt-alias-lambda', concept: '两种波长', type: 'numeric',
      prompt: 'q = π/2a 的格波还有另一个等价的波数 q′ = q + 2π/a = 5π/2a。对应的波长 λ′ = 2π/q′ 是多少个 a？',
      answer: 0.8, tol: 0.01, unit: 'a',
      go: { act: 'latt-alias', label: '去看琥珀色那条短波' },
      explain: '对。2π ÷ (5π/2a) = 4a/5 = 0.8 a，比原子间距还短——但它照样穿过每一个原子。',
      retry: '把 q′ = 5π/(2a) 代入 λ = 2π/q。'
    },
    {
      qid: 'latt-bk', concept: '周期边界', go: { act: 'latt-ring', label: '去环上找这些分立的 q' },
      prompt: '玻恩–卡门边界条件（周期性边界条件）要求 e^(iNqa) = 1，由此得到的 q 是：',
      options: [
        { label: '分立的：q = 2πl/(Na)，l 为整数，在第一布里渊区里恰好 N 个', correct: true, explain: '正确。首尾相接的条件只在 Nqa 是 2π 的整数倍时才成立，所以 q 只能取分立的值。' },
        { label: '连续的：q 可以取任意值', correct: false, explain: 'e^(iNqa) = 1 不是对任意 q 都成立，q 只能取 2πl/(Na) 这些分立的值。' },
        { label: '只有 q = 0 一个值', correct: false, explain: 'q = 0 只是其中一个（整条链一起动）。l 取不同的整数就得到不同的 q。' }
      ]
    },
    {
      qid: 'latt-bk-count', concept: '周期边界', type: 'numeric',
      prompt: '一维单原子链有 N = 200 个原子。加周期性边界条件后，第一布里渊区里有多少个不同的 q（也就是多少支独立的格波）？',
      answer: 200, tol: 0, unit: '个',
      go: { act: 'latt-ring', label: '去环上把 q 收集齐再数一数' },
      explain: '对。q = 2πl/(Na)，l 在 −π/a < q ≤ π/a 里恰好取 N 个整数，所以有 N 个不同的 q。N 个原子有 N 个自由度，正好对应 N 支格波。',
      retry: '数一数 l 在 −π/a < q ≤ π/a 里能取几个整数：q = 2πl/(Na)。'
    },
    {
      qid: 'latt-bk-why', concept: '周期边界', go: { act: 'latt-ring', label: '去看环上的行波' },
      prompt: '处理晶格振动时用「首尾相接」的周期性边界条件，而不是把两端固定，原因是：',
      options: [
        { label: '首尾相接的链上既可以有行波也可以有驻波；对一大块晶体来说，边界怎么设几乎不影响体内的振动', correct: true, explain: '正确。固定两端只允许驻波（两端是波节）；周期边界下两种都允许，而且 q 的取值非常规整：q = 2πl/(Na)。' },
        { label: '因为真实晶体的两端真的是接在一起的', correct: false, explain: '真实晶体并不会首尾相接。这样取边界是一种数学处理，对足够大的晶体，表面的影响可以忽略。' },
        { label: '因为固定两端时原子无法振动', correct: false, explain: '固定两端也能振动，只是只允许驻波。' }
      ]
    },
    {
      qid: 'latt-lowpass', concept: '滤波器', go: { act: 'latt-lowpass', label: '去用高于 ωmax 的频率驱动链条' },
      prompt: '一维单原子链，用高于 ωmax = 2√(β/m) 的频率驱动它的一端，链上各原子的响应是：',
      options: [
        { label: '只有靠近驱动端的几个原子在动，振幅按指数衰减，波传不过去', correct: true, explain: '正确。ω > ωmax 时波数是复数 q = π/a + iκ，振幅按指数衰减。单原子链相当于一个低通滤波器。' },
        { label: '所有原子以相同的振幅跟着振动', correct: false, explain: '那是通带里的情形。高于 ωmax 的频率在链里找不到对应的实数波数。' },
        { label: '原子完全不动', correct: false, explain: '被驱动的原子附近仍在振动，只是传不远。' }
      ]
    },
    {
      qid: 'latt-bandpass', concept: '滤波器', go: { act: 'latt-bandpass', label: '去把驱动线拖进频率隙' },
      prompt: '一维双原子链，频率落在频率隙 √(2β/M) < ω < √(2β/m) 里的振动：',
      options: [
        { label: '传不过去（波数为复数）；只有两段频率能通过，所以是带通滤波器', correct: true, explain: '正确。声学支以下是一段通带，光学支所在的是另一段，中间的频率隙传不过去。' },
        { label: '传得最快', correct: false, explain: '频率隙里的波数是复数，振幅按指数衰减。到「滤波器」里把驱动线拖进频率隙看看。' },
        { label: '和别的频率一样能通过', correct: false, explain: '频率隙正是双原子链特有的「禁带」：这段频率传不过去。' }
      ]
    },
    {
      qid: 'latt-di-bz', concept: '双原子链', go: { act: 'latt-di', label: '去双原子链的色散图上看 q 的范围' },
      prompt: '一维双原子链（最近邻间距 a）的第一布里渊区是：',
      options: [
        { label: '−π/2a < q ≤ π/2a', correct: true, explain: '正确。链的周期是 2a，布里渊区宽度 2π/(2a) = π/a。' },
        { label: '−π/a < q ≤ π/a', correct: false, explain: '那是单原子链的布里渊区。双原子链的周期是 2a，要缩小一半。' },
        { label: '−2π/a < q ≤ 2π/a', correct: false, explain: '反而变大了。周期 2a → 布里渊区宽度 2π/(2a) = π/a。' }
      ]
    },
    {
      qid: 'latt-di-long', concept: '双原子链', go: { act: 'latt-di-long', label: '去长波极限看两种原子怎么动' },
      prompt: '双原子链的长波极限 q → 0：光学支上两种原子的运动是：',
      options: [
        { label: '两种原子反相振动，振幅比 B/A = −m/M，质心保持不动', correct: true, explain: '正确。mA + MB = 0，质心不动。这像分子内部的振动，可以和光耦合，所以叫光学支。' },
        { label: '两种原子同相振动，像声波', correct: false, explain: '同相的是长波声学支：ω ≈ a√(2β/(m+M))·q，两种原子一起动。' },
        { label: '只有重原子在动', correct: false, explain: '只有一种原子动，发生在区边界 q = π/2a，不是 q → 0。' }
      ]
    },
    {
      qid: 'latt-di-omega', concept: '双原子链', type: 'numeric',
      prompt: '笔记 p26 的例题：一维复式格子中 m = 5×1.67×10⁻²⁷ kg，M/m = 4，β = 15 N/m。声学波频率的最大值 √(2β/M) 是多少？以 10¹³ rad/s 为单位填入数字（保留一位小数）。',
      answer: 3.0, tol: 0.1, unit: '× 10¹³ rad/s',
      go: { act: 'latt-di-edge', label: '去区边界看声学支的最高频率' },
      explain: '对。M = 4m = 3.34×10⁻²⁶ kg，√(2×15 ÷ 3.34×10⁻²⁶) = 3.0×10¹³ rad/s。按同样的算法，光学波最大值 √(2β/μ) 是它的 √5 倍 ≈ 6.7，最小值 √(2β/m) 是它的 2 倍 ≈ 6.0（μ = mM/(m+M)，M/m = 4 时 μ = 0.2M = 0.8m）。笔记上这题的答案写成了 10¹⁴ rad/s：系数 3、6、6.7 都对，但按题给的 m 算，数量级是 10¹³。',
      retry: '先算出 M = 4m = 3.34×10⁻²⁶ kg，再代入 √(2β/M)。'
    },
    {
      qid: 'latt-di-ratio', concept: '双原子链', type: 'numeric',
      prompt: '双原子链的区边界：声学支最高频率 √(2β/M) 与光学支最低频率 √(2β/m) 之间是频率隙。M = 4m 时，后者是前者的几倍？',
      answer: 2, tol: 0.01, unit: '倍',
      go: { act: 'latt-di-edge', label: '去区边界看这两个频率' },
      explain: '对。√(M/m) = √4 = 2。频率隙的宽窄取决于两种原子的质量差，M = m 时隙闭合。',
      retry: '两个频率相除：√(2β/m) ÷ √(2β/M) = √(M/m)。'
    },
    {
      qid: 'latt-no-optical', concept: '3n 支', go: { act: 'latt-br', label: '去数铜的原胞里有几个原子' },
      prompt: '什么情况下晶体没有光学支格波？',
      options: [
        { label: '原胞里只有一个原子（n = 1，简单晶格）：光学支数 3n − 3 = 0', correct: true, explain: '正确。任何晶体都有声学支，但简单晶格没有光学支。' },
        { label: '原胞里有两个原子时', correct: false, explain: 'n = 2 时光学支有 3n − 3 = 3 支。' },
        { label: '温度很低时', correct: false, explain: '支数由原胞里的原子数决定，和温度无关。' }
      ]
    },
    {
      qid: 'latt-3n', concept: '3n 支', type: 'numeric',
      prompt: '某晶体一个原胞里有 4 个原子。它的格波共有多少支？',
      answer: 12, tol: 0, unit: '支',
      go: { act: 'latt-br', label: '去数一数石墨的支数' },
      explain: '对。3n = 12 支：其中 3 支声学支，9 支光学支。',
      retry: '每个原子有 3 个振动方向。'
    },
    {
      qid: 'latt-3n-total', concept: '3n 支', go: { act: 'latt-br', label: '去调原胞数 N 看振动模总数' },
      prompt: '三维晶体有 N 个原胞，每个原胞 n 个原子。格波的总支数、声学支数、振动模总数分别是：',
      options: [
        { label: '3n 支；3 支声学支；3nN 个振动模', correct: true, explain: '正确。声学支 3 支（1 纵 2 横），光学支 3n − 3 支；每支里有 N 个分立的 q，所以振动模一共 3nN 个，等于原子的总自由度。' },
        { label: '3 支；3 支声学支；3N 个振动模', correct: false, explain: '每个原胞 n 个原子就有 3n 支，只是其中只有 3 支是声学支。' },
        { label: '3n 支；3n 支声学支；3n 个振动模', correct: false, explain: '声学支永远只有 3 支（1 纵 2 横），其余 3n − 3 支是光学支；每支有 N 个振动模。' }
      ]
    },
    {
      qid: 'latt-lt', concept: '长声学波', go: { act: 'latt-br', label: '去看纵波和横波的差别' },
      prompt: '三维晶体中，长声学波有 3 支，它们是：',
      options: [
        { label: '1 支纵波 + 2 支（相互垂直的）横波', correct: true, explain: '正确。位移沿着传播方向的只有 1 种；垂直于传播方向的方向有两个，各对应一支横波。' },
        { label: '3 支都是纵波', correct: false, explain: '传播方向只有一个，沿它振动的纵波只有一支；垂直于它的平面里有两个独立方向，对应两支横波。' },
        { label: '2 支纵波 + 1 支横波', correct: false, explain: '反了：纵向 1 支，横向 2 支。' }
      ]
    },
    {
      qid: 'latt-bz-vol', concept: '三维布里渊区', type: 'numeric',
      prompt: '面心立方晶体的常规晶胞体积为 a³，原胞体积 Ω = a³/4。第一布里渊区的体积 (2π)³/Ω 是 (4π/a)³ 的多少倍？',
      answer: 0.5, tol: 0.01, unit: '倍',
      go: { act: 'reciprocal', label: '去晶格页看面心立方的第一布里渊区' },
      explain: '对。(2π)³/Ω = 4·(2π)³/a³ = 32π³/a³，而 (4π/a)³ = 64π³/a³，所以是它的 ½。面心立方的倒格子是体心立方，边长 4π/a，但那个立方体里有两个倒格点，第一布里渊区只占它的一半。',
      retry: '先算 (2π)³ ÷ (a³/4)，再和 (4π/a)³ = 64π³/a³ 比较。'
    },
    // ---------- 布里渊区体积（笔记 p28） ----------
    {
      qid: 'latt-bz-count', concept: '布里渊区体积', go: { act: 'latt-bzvol', label: '去常规立方胞里点着数一遍' },
      prompt: '体心立方晶体的倒格子是面心立方。边长 4π/a 的常规立方胞里，一共有几个倒格点？',
      options: [
        { label: '4 个：角上 8 个各算 ⅛，面心 6 个各算 ½', correct: true, explain: '正确。8×⅛ + 6×½ = 1 + 3 = 4。' },
        { label: '2 个', correct: false, explain: '2 个是面心立方晶体的情形（它的倒格子是体心立方）：8×⅛ + 1 = 2。体心立方的倒格子是面心立方。' },
        { label: '1 个', correct: false, explain: '1 个是简单立方的情形。体心立方的倒格子是面心立方，常规立方胞里有 4 个倒格点。' }
      ]
    },
    {
      qid: 'latt-bz-vol-bcc', concept: '布里渊区体积', type: 'numeric',
      prompt: '体心立方晶体的原胞体积 Ω = a³/2。第一布里渊区的体积 (2π)³/Ω 是 (4π/a)³ 的多少倍？（可以填分数）',
      answer: 0.25, tol: 0.005, unit: '倍',
      go: { act: 'latt-bzvol-bcc', label: '去数体心立方的倒格点' },
      explain: '对。(2π)³/Ω = 2·(2π)³/a³ = 16π³/a³，(4π/a)³ = 64π³/a³，比值 ¼——正好是「常规胞里 4 个倒格点，每个布里渊区分到一个」。',
      retry: '先算 (2π)³ ÷ (a³/2) = 16π³/a³，再和 (4π/a)³ = 64π³/a³ 相除。'
    },
    {
      qid: 'latt-bz-same', concept: '布里渊区体积', go: { act: 'latt-bzvol', label: '去换三种晶体比一比' },
      prompt: '简单立方、体心立方、面心立方三种晶体的晶格常数都是 a。它们第一布里渊区的体积 (2π)³/Ω：',
      options: [
        { label: '面心立方的最大：是简单立方的 4 倍；体心立方是 2 倍', correct: true, explain: '正确。原胞越小，布里渊区越大：Ω = a³、a³/2、a³/4，对应 (2π)³/a³ 的 1、2、4 倍。' },
        { label: '简单立方的最大，因为它的原胞最大', correct: false, explain: '正好反过来：体积 = (2π)³/Ω，原胞越大，布里渊区越小。' },
        { label: '三种一样大', correct: false, explain: '布里渊区的体积等于倒格子原胞的体积 (2π)³/Ω，Ω 不同就不同。' }
      ]
    },
    // ---------- 长光学波：黄昆方程（笔记 p28–29） ----------
    {
      qid: 'latt-huang-move', concept: '长光学波', go: { act: 'latt-huang', label: '去看正负离子怎么振动' },
      prompt: '由正负两种离子组成的晶体，在长光学波下会出现宏观极化现象。这时正负离子是怎样运动的？',
      options: [
        { label: '正负离子反向振动，每个原胞的质心不动', correct: true, explain: '正确。相对位移 u = u₊ − u₋ 不为零，晶体出现宏观极化。模型里 M·u₊ = −m·u₋。' },
        { label: '正负离子一起同相振动', correct: false, explain: '同相振动、质心跟着动的是长声学波，不产生离子的相对位移。' },
        { label: '只有正离子在振动', correct: false, explain: '质心不动要求 M·u₊ = −m·u₋，两种离子都在动，只是振幅和质量成反比。' }
      ]
    },
    {
      qid: 'latt-huang-eq', concept: '长光学波', go: { act: 'latt-huang', label: '去看黄昆方程和右侧读数的对应' },
      prompt: '黄昆方程：Ẇ = b₁₁W + b₁₂E⃗，P⃗ = b₂₁W + b₂₂E⃗（W = √(μ/Ω)·(u₊ − u₋)）。两式的含义分别是：',
      options: [
        { label: '第一式：离子相对振动的动力学方程；第二式：相对位移产生的极化 + 宏观电场带来的附加极化', correct: true, explain: '正确。笔记 p28 的两条红字旁注就是这个意思。' },
        { label: '两式分别是能量守恒和动量守恒', correct: false, explain: '它们不是守恒律：一个是离子的运动方程，一个是极化的来源。' },
        { label: '第一式是热传导方程，第二式是状态方程', correct: false, explain: '两式都只围绕一件事：正负离子的相对位移 W、极化 P⃗ 和宏观电场 E⃗ 之间的关系。' }
      ]
    },
    {
      qid: 'latt-huang-sym', concept: '长光学波', go: { act: 'latt-huang', label: '去对比读数里的 b₁₂ 和 b₂₁' },
      prompt: '关于黄昆方程的系数，可以证明：',
      options: [
        { label: 'b₁₂ = b₂₁', correct: true, explain: '正确。笔记上写着「可证：b₁₂ = b₂₁」：推离子的力和离子的极化来自同一个有效电荷。' },
        { label: 'b₁₁ = b₂₂', correct: false, explain: 'b₁₁ = −ω_TO² 是负的频率平方，b₂₂ = ε∞ − 1 是电子的极化率，两者没有相等关系。' },
        { label: '四个系数互不相关', correct: false, explain: 'b₁₂ 和 b₂₁ 是相等的。' }
      ]
    },
    {
      qid: 'latt-huang-lo', concept: '长光学波', go: { act: 'latt-huang-trans', label: '去把纵波切成横波，看频率怎么变' },
      prompt: '长光学波中，纵波（LO）的频率比横波（TO）高。原因是：',
      options: [
        { label: '离子的纵向位移产生极化，还伴随一个退极化电场，多了一份恢复力', correct: true, explain: '正确。横波没有这个电场，频率就低一些。' },
        { label: '纵波里离子的质量更大', correct: false, explain: '质量是离子的属性，和振动方向无关。' },
        { label: '纵波跑得更快，所以频率更高', correct: false, explain: '长波极限下两支波的群速度都是零；频率高低只由恢复力决定。' }
      ]
    },
    {
      qid: 'latt-huang-lst', concept: '长光学波', type: 'numeric',
      prompt: 'LST 关系：ω_LO²/ω_TO² = ε(0)/ε(∞)。NaCl 的 ε(0) = 5.9，ε(∞) = 2.25，ν_TO = 4.9 THz。预言的 ν_LO 是多少 THz（保留一位小数）？',
      answer: 7.9, tol: 0.1, unit: 'THz',
      go: { act: 'latt-huang', label: '去看右侧的 LST 一行' },
      explain: '对。ν_LO = 4.9 × √(5.9/2.25) = 4.9 × 1.62 = 7.9 THz。',
      retry: 'ν_LO = ν_TO × √(ε(0)/ε(∞))，先算根号里的 5.9 ÷ 2.25。'
    },
    {
      qid: 'latt-huang-lst-model', concept: '长光学波', type: 'numeric',
      prompt: '在模型默认参数下（Z = 1，ε∞ = 2.5），读数里「LST：ε(0)/ε∞ 对 ω_LO²/ω_TO²」两边相等。这个数是多少（保留一位小数）？',
      answer: 1.4, tol: 0.01, unit: '',
      go: { act: 'latt-huang', label: '去读数里找 LST 那一行' },
      explain: '对。ε(0) = ε∞ + Z²/(kΩ) = 2.5 + 1 = 3.5，3.5 ÷ 2.5 = 1.4；ω_LO² = ω_TO² + Z²/(μΩε∞) = 1.5 + 0.6 = 2.1，2.1 ÷ 1.5 = 1.4。',
      retry: 'ε(0)/ε∞ = 3.5 ÷ 2.5。'
    },
    // ---------- 振动谱的实验测定（笔记 p29） ----------
    {
      qid: 'latt-probe-why', concept: '实验测定', go: { act: 'latt-probe', label: '去换成中子看它能碰到哪些 q' },
      prompt: '中子的非弹性散射是确定晶格振动谱最有效的方法，主要是因为：',
      options: [
        { label: '中子的能量和波数都跟声子差不多，能量损失和动量转移都测得出来', correct: true, explain: '正确。实验中测入射和散射中子的能量得到 ħω，由两者的几何关系定出声子的波矢。' },
        { label: '中子的能量极高，能把任何声子都打出来', correct: false, explain: '能量太高反而分不清：X 射线就是这样，能量变化只占百万分之几。' },
        { label: '中子不带电，所以不与晶格作用', correct: false, explain: '不带电使中子能深入晶体并与原子核作用，正是因为有作用才能被散射。' }
      ]
    },
    {
      qid: 'latt-probe-how', concept: '实验测定', go: { act: 'latt-probe', label: '去看散射三角形' },
      prompt: '用中子非弹性散射测声子谱：固定入射中子，怎样得到一个声子的频率和波矢？',
      options: [
        { label: '能量差给出 ħω；入射和散射中子的方向定出动量转移，减去晶格提供的倒格矢后得到 q', correct: true, explain: '正确。k⃗_i = k⃗_f + q⃗ + G⃗，G⃗ 是倒格矢。' },
        { label: '只测入射中子的能量', correct: false, explain: '频率来自入射和散射中子的能量差。' },
        { label: '测中子跑了多长时间', correct: false, explain: '用的是能量守恒和动量守恒，不是计时。' }
      ]
    },
    {
      qid: 'latt-probe-limit', concept: '实验测定', go: { act: 'latt-probe', label: '去试试能量调低会怎样' },
      prompt: '中子非弹性散射测格波谱的局限性是：',
      options: [
        { label: '不适用于原子核对中子有强俘获能力的情况', correct: true, explain: '正确。这是笔记上的原话。' },
        { label: '只能测 q ≈ 0 附近的声子', correct: false, explain: '那是可见光的局限：波数只有 10⁻³ Å⁻¹ 量级。' },
        { label: '只能测光学支', correct: false, explain: '声学支和光学支都能测，只要入射能量够。' }
      ]
    },
    {
      qid: 'latt-probe-xray', concept: '实验测定', go: { act: 'latt-probe-xray', label: '去换成 X 射线看能量变化占多少' },
      prompt: 'X 射线的波数足够大，为什么却很难用它测格波谱？',
      options: [
        { label: '它的能量（几 keV）比声子高上百万倍，散射前后的能量变化只占百万分之几，分辨不出来', correct: true, explain: '正确。动量是够的，差在能量的分辨上。' },
        { label: 'X 射线的波数太小，够不到布里渊区的边界', correct: false, explain: '波数太小的是可见光。X 射线的波数和倒格矢是同一个量级。' },
        { label: 'X 射线会被晶体全部吸收', correct: false, explain: 'X 射线能穿过晶体，问题在能量差太小。' }
      ]
    },
    {
      qid: 'latt-probe-raman', concept: '实验测定', go: { act: 'latt-probe-light', label: '去换成可见光看它能碰到哪些 q' },
      prompt: '可见光的非弹性散射：发射或吸收光学声子的散射叫什么？',
      options: [
        { label: '喇曼散射', correct: true, explain: '正确。发射或吸收声学声子的叫布里渊散射。' },
        { label: '布里渊散射', correct: false, explain: '布里渊散射对应的是声学声子；光学声子的是喇曼散射。' },
        { label: '康普顿散射', correct: false, explain: '康普顿散射是光子和电子的散射，不涉及声子。' }
      ]
    },
    {
      qid: 'latt-probe-k', concept: '实验测定', type: 'numeric',
      prompt: '中子的能量和波数：E = 2.07 × k²（E 以 meV、k 以 Å⁻¹ 计）。波数 k = 2 Å⁻¹ 的中子，能量是多少 meV（保留两位小数）？',
      answer: 8.29, tol: 0.02, unit: 'meV',
      go: { act: 'latt-probe', label: '去拖探针能量，看读数里的入射波数' },
      explain: '对。E = 2.07 × 4 = 8.29 meV。它和声子的能量（几到几十 meV）、波数（Å⁻¹ 量级）正好是一家人——这就是中子好用的原因。',
      retry: '把 k = 2 代进 E = 2.07 × k²。'
    },
    // 占位：两条色散关系的「推导闯关」在晶格振动页内进行，答题记录挂在这两个 qid 上
    { qid: 'latt-derive-mono', concept: '单原子链推导', type: 'inmodule', prompt: '推导闯关：一维单原子链' },
    { qid: 'latt-derive-di', concept: '双原子链推导', type: 'inmodule', prompt: '推导闯关：一维双原子链' }
  ],
  thermal: [
    // ---------- 声子统计（笔记 p22–23、28） ----------
    {
      qid: 'phonon-bose-limit', concept: '声子统计', type: 'numeric',
      prompt: '平均声子数 n̄ = 1/(e^{ħω/k_BT} − 1)。当 k_BT = 10 ħω 时，n̄ 约等于多少（保留一位小数）？',
      answer: 9.5, tol: 0.1, unit: '个',
      go: { act: 'thermal-stat-hot', label: '去把温度调高，和 k_BT/ħω 比一比' },
      explain: '对。n̄ = 1/(e^{0.1} − 1) = 9.51 ≈ 10 = k_BT/ħω：高温下 n̄ ≈ k_BT/ħω。',
      retry: 'ħω/k_BT = 0.1，先算 e^{0.1} − 1 ≈ 0.105。'
    },
    {
      qid: 'phonon-high', concept: '声子统计', go: { act: 'thermal-stat-hot', label: '去高温下对比两个极限' },
      prompt: '温度很高（k_BT ≫ ħω）时，一支格波里的平均声子数 n̄ 近似等于：',
      options: [
        { label: 'k_BT/ħω', correct: true, explain: '正确。eˣ ≈ 1 + x，n̄ ≈ 1/x = k_BT/ħω。' },
        { label: 'e^{−ħω/k_BT}', correct: false, explain: '这是低温极限。' },
        { label: 'ħω/k_BT', correct: false, explain: '倒过来了：温度越高，声子越多。' }
      ]
    },
    {
      qid: 'phonon-low', concept: '声子统计', go: { act: 'thermal-stat', label: '去把温度调低看 n̄ 怎么掉' },
      prompt: '温度很低（ħω ≫ k_BT）时，平均声子数 n̄ 近似等于：',
      options: [
        { label: 'e^{−ħω/k_BT}：随温度下降按指数趋于零，声子被「冻结」', correct: true, explain: '正确。' },
        { label: 'k_BT/ħω，按线性趋于零', correct: false, explain: '线性趋于零的是高温极限的式子；低温下是指数式的。' },
        { label: '保持为 1', correct: false, explain: '声子数不是固定的，温度低了平均声子数趋于零。' }
      ]
    },
    {
      qid: 'phonon-fluct', concept: '声子统计', go: { act: 'thermal-stat', label: '去抽 100 次，看声子数的分布' },
      prompt: '关于一支格波里的声子数，下面哪种说法对？',
      options: [
        { label: '每次去看，声子数都可能不同；只有平均值由温度决定', correct: true, explain: '正确。抽样得到的分布有涨落，平均之后才和公式 n̄ 对上。' },
        { label: '每支格波里永远只有一个声子', correct: false, explain: '声子是玻色子，同一个模式里可以有很多个。' },
        { label: '声子数绝对守恒，温度再高也不会变多', correct: false, explain: '声子数不守恒，升温会产生更多声子。' }
      ]
    },
    {
      qid: 'phonon-p0', concept: '声子统计', type: 'numeric',
      prompt: '当 ħω = k_BT（x = 1）时，这支格波里一个声子也没有的概率 P(0) = 1 − e⁻ˣ 是多少（保留两位小数）？',
      answer: 0.63, tol: 0.01, unit: '',
      go: { act: 'thermal-stat', label: '去把温度拖到 k_BT = ħω 附近' },
      explain: '对。P(0) = 1 − e⁻¹ = 0.63：即使温度刚好等于一个声子的能量，也有六成多的概率一个声子都没有。',
      retry: 'e⁻¹ ≈ 0.368。'
    },
    {
      qid: 'phonon-zero', concept: '声子统计', type: 'numeric',
      prompt: 'T → 0 时原子并没有停下。一维单原子链（ħω = 2|sin(q/2)|，以 ħ√(β/m) 计）每个原子还剩多少零点能？保留三位小数。',
      answer: 0.637, tol: 0.003, unit: 'ħ√(β/m)',
      go: { act: 'thermal-stat', label: '去把温度拖到最低，看右下角的能量读数' },
      explain: '对。每个模式的零点能是 ½ħω，在整条链上平均：(1/π)∫₀^π sin(q/2)dq = 2/π = 0.637。',
      retry: '每个模式的零点能是 ½ħω，把它在所有 q 上平均。'
    },
    // ---------- 模式密度（笔记 p31） ----------
    {
      qid: 'modes-def', concept: '模式密度', go: { act: 'thermal-modes', label: '去拖频率窗口，数窗口里的点' },
      prompt: '模式密度（频率分布函数）g(ω) 中的 g(ω)dω 表示：',
      options: [
        { label: '频率在 ω 到 ω + dω 之间的振动模数', correct: true, explain: '正确。把 q 点的数目换成频率的数目：dn = g(ω)dω。' },
        { label: '频率为 ω 的声子数', correct: false, explain: '声子数由玻色–爱因斯坦分布决定，和温度有关；g(ω) 只是数振动模。' },
        { label: '频率在 ω 到 ω + dω 之间的能量', correct: false, explain: '那是 g(ω) 乘上每个模的平均能量之后的事。' }
      ]
    },
    {
      qid: 'modes-total', concept: '模式密度', type: 'numeric',
      prompt: '一维单原子链有 N = 24 个原子。把所有频率上的模式数加起来，∫g(ω)dω 等于多少？',
      answer: 24, tol: 0, unit: '个',
      go: { act: 'thermal-modes', label: '去把窗口从 0 拖到头，累加窗口里的模式数' },
      explain: '对。把 q 点投影到 ω 轴上只是换了一种数法，点还是那些点：总数等于振动模总数 = 原子的自由度数 N。',
      retry: '数的是振动模。一个原子一个自由度。'
    },
    {
      qid: 'modes-mono', concept: '模式密度', go: { act: 'thermal-modes-edge', label: '去把窗口拖到区边界，对比闭式结果' },
      prompt: '一维单原子链（N 个原子，最高频率 ωm）的模式密度是：',
      options: [
        { label: 'g(ω) = 2N/(π√(ωm² − ω²))', correct: true, explain: '正确。由 ω = ωm sin(qa/2) 把 q 点投影到 ω 轴上得到（笔记 p31）。' },
        { label: 'g(ω) ∝ ω²', correct: false, explain: 'ω² 是三维低频的情形。' },
        { label: 'g(ω) 是常数 N/ωm', correct: false, explain: '色散曲线是弯的，投影过去点并不均匀。' }
      ]
    },
    {
      qid: 'modes-edge', concept: '模式密度', go: { act: 'thermal-modes-edge', label: '去把窗口拖到 ωm 旁边' },
      prompt: '一维单原子链的 g(ω) 在区边界频率 ωm 处：',
      options: [
        { label: '发散：色散曲线在这里最平，很多 q 点挤在同一个频率附近', correct: true, explain: '正确。g(ω) = 2N/(π√(ωm² − ω²)) 在 ω → ωm 时趋于无穷。' },
        { label: '等于零', correct: false, explain: '为零的是频率隙里（双原子链的情形）。' },
        { label: '是有限的常数', correct: false, explain: '把窗口拖到 ωm 旁边：窗口里的模式数一下变得很多。' }
      ]
    },
    {
      qid: 'modes-3d', concept: '模式密度', go: { act: 'thermal-modes-3d', label: '去切到三维晶格，看低频的占比' },
      prompt: '三维晶格的低频部分，g(ω) 随 ω 怎么变？',
      options: [
        { label: 'g(ω) ∝ ω²：ω ≈ ck，半径为 ω/c 的球里装的模式数 ∝ ω³，微分后是 ω²', correct: true, explain: '正确。这就是德拜模型里 g(ω) ∝ ω² 的来历。' },
        { label: 'g(ω) ∝ ω', correct: false, explain: '∝ ω 是二维的情形。' },
        { label: 'g(ω) 是常数', correct: false, explain: '低频下没有那么多模式，g 从零开始增长。' }
      ]
    },
    {
      qid: 'modes-gap', concept: '模式密度', go: { act: 'thermal-modes-di', label: '去切到双原子链，把窗口拖进频率隙' },
      prompt: '一维双原子链，在频率隙里（声学支最高频率和光学支最低频率之间）g(ω) 等于：',
      options: [
        { label: '0：没有任何振动模落在这个频率区间', correct: true, explain: '正确。窗口里一个点也没有。' },
        { label: '发散', correct: false, explain: '发散发生在区边界附近。' },
        { label: '达到最大值', correct: false, explain: '频率隙里恰恰是一个模式也没有。' }
      ]
    },
    {
      qid: 'modes-share', concept: '模式密度', type: 'numeric',
      prompt: '三维简立方晶格（ω = 2√(sin²(kₓ/2) + sin²(k_y/2) + sin²(k_z/2))）。频率低于 ω = 0.6 的振动模，占全部振动模的百分之几（保留一位小数）？',
      answer: 0.4, tol: 0.03, unit: '%',
      go: { act: 'thermal-modes-3d', label: '去读「频率低于 0.6 的模式占比」' },
      explain: '对。48×48×48 个 k 点里只有 0.4% 落在 ω < 0.6：三维晶格的低频模式非常少——所以低温热容才会掉下去。',
      retry: '在页面上切到「三维简立方晶格」，读右侧的占比那一行。'
    },
    // ---------- 热容：爱因斯坦与德拜（笔记 p30） ----------
    {
      qid: 'heat-einstein', concept: '热容', go: { act: 'thermal-heat-einstein', label: '去看爱因斯坦模型在低温下怎么掉' },
      prompt: '爱因斯坦模型的核心假设是：',
      options: [
        { label: '每个原子独立地以同一个频率 ω₀ 振动，忽略了各格波之间的频率差别', correct: true, explain: '正确。' },
        { label: '把晶体看成连续介质，弹性波 ω = cq', correct: false, explain: '这是德拜模型。' },
        { label: '原子之间没有相互作用，也不振动', correct: false, explain: '原子在振动，只是被假设成互不相干的同频率振子。' }
      ]
    },
    {
      qid: 'heat-debye', concept: '热容', go: { act: 'thermal-heat', label: '去看德拜模型和真实链贴合得多近' },
      prompt: '德拜模型的核心假设是：',
      options: [
        { label: '把晶体看作连续介质，弹性波 ω = cq；考虑了频率分布，并假定纵波、横波速度相同', correct: true, explain: '正确。温度越低，这个近似就越好。' },
        { label: '所有原子以同一个频率振动', correct: false, explain: '这是爱因斯坦模型。' },
        { label: '晶体中只有光学支格波', correct: false, explain: '德拜模型只保留低频的声学波（弹性波）。' }
      ]
    },
    {
      qid: 'heat-low', concept: '热容', go: { act: 'thermal-heat-low', label: '去把温度拖到最低，比一比谁掉得快' },
      prompt: '低温下固体的热容主要来自：',
      options: [
        { label: '低频的声学支格波', correct: true, explain: '正确。高频的格波已经被冻结，只有低频声学支还在贡献热容。' },
        { label: '高频的光学支格波', correct: false, explain: '低温下 ħω ≫ k_BT，高频格波的声子被冻结。' },
        { label: '所有格波平均出力', correct: false, explain: '高温时才是所有格波平均出力（杜隆–珀蒂）。' }
      ]
    },
    {
      qid: 'heat-einstein-low', concept: '热容', go: { act: 'thermal-heat-low', label: '去低温下看琥珀线（爱因斯坦）' },
      prompt: '低温下爱因斯坦模型的热容比实验值下降得快得多，原因是：',
      options: [
        { label: '它只有一种频率：温度一低，这些振子全都冻住了；真实晶体里还有低频声学支在贡献热容', correct: true, explain: '正确。爱因斯坦模型按指数下降，实验是 T³。' },
        { label: '它考虑的频率太多', correct: false, explain: '正相反，它只有一种频率。' },
        { label: '它忽略了零点能', correct: false, explain: '零点能和温度无关，对热容没有贡献。' }
      ]
    },
    {
      qid: 'heat-t3', concept: '热容', type: 'numeric',
      prompt: '低温下德拜模型的热容 C_v = (12π⁴/5)Nk_B(T/Θ_D)³。当 T = Θ_D/10 时，热容是杜隆–珀蒂值 3Nk_B 的百分之几（保留一位小数）？',
      answer: 7.8, tol: 0.2, unit: '%',
      go: { act: 'thermal-heat-low', label: '去读 T³ 律那一行和德拜模型的差别' },
      explain: '对。(12π⁴/5) × 0.001 ÷ 3 = 7.8%。德拜模型的精确值是 7.6%，T³ 律在 T = Θ_D/10 时已经很接近。',
      retry: '先算 (1/10)³ = 0.001，再乘 12π⁴/5 ≈ 233.8，最后除以 3。'
    },
    {
      qid: 'heat-diamond', concept: '热容', type: 'numeric',
      prompt: '金刚石的德拜温度 Θ_D = 2230 K。室温 295 K 下，它的热容大约是杜隆–珀蒂值的百分之几（保留整数）？',
      answer: 16, tol: 0.6, unit: '%',
      go: { act: 'thermal-heat-room', label: '去点金刚石，看室温落在曲线的哪里' },
      explain: '对。T/Θ_D = 0.13，热容只有杜隆–珀蒂值的 16% 左右：室温对金刚石来说还是「低温」。',
      retry: '在页面上点「金刚石」，读右侧「室温 295 K 时占杜隆–珀蒂的比例」。'
    },
    {
      qid: 'heat-dp', concept: '热容', type: 'numeric',
      prompt: '杜隆–珀蒂定律：固体中每个原子的热容是 3k_B。1 摩尔原子的热容 3R 是多少 J/(mol·K)（保留一位小数）？',
      answer: 24.9, tol: 0.1, unit: 'J/(mol·K)',
      go: { act: 'thermal-heat', label: '去看高温端热容趋于 3（以 k_B 计）' },
      explain: '对。3 × 8.314 = 24.9 J/(mol·K)。只在高温下成立：低温要用量子理论（德拜模型）。',
      retry: 'R = 8.314 J/(mol·K)。'
    },
    // ---------- 倒逆过程（笔记 p33） ----------
    {
      qid: 'umk-def', concept: '倒逆过程', go: { act: 'thermal-umklapp', label: '去让 q₁ + q₂ 跑出布里渊区' },
      prompt: '在声子碰撞的倒逆过程中：',
      options: [
        { label: '声子的动量发生很大的变化，从而改变热流的方向', correct: true, explain: '正确。' },
        { label: '声子的总能量不守恒', correct: false, explain: '能量仍然守恒；变的是动量。' },
        { label: '声子数一定减少', correct: false, explain: '碰撞过程里声子数可以变，但这不是倒逆过程的特征。' }
      ]
    },
    {
      qid: 'umk-when', concept: '倒逆过程', go: { act: 'thermal-umklapp', label: '去对比正常过程和倒逆过程' },
      prompt: '两个声子相撞合成一个新声子。发生倒逆过程的条件是：',
      options: [
        { label: 'q₁ + q₂ 跑出了第一布里渊区，要减去一个倒格矢 G 才落回区内', correct: true, explain: '正确。合成声子的波矢 q₃ = q₁ + q₂ − G。' },
        { label: '两个声子的频率相同', correct: false, explain: '频率是否相同和倒逆与否无关，看的是波矢之和有没有出界。' },
        { label: '两个声子迎面相撞', correct: false, explain: '迎面相撞时 q₁ + q₂ 反而小，往往是正常过程。' }
      ]
    },
    {
      qid: 'umk-num', concept: '倒逆过程', type: 'numeric',
      prompt: 'q₁ = q₂ = 0.8 π/a，q₁ + q₂ = 1.6 π/a 超出了区边界 π/a。合成声子的波矢 q₃ = q₁ + q₂ − G（G = 2π/a）是多少？以 π/a 为单位填入数字（保留一位小数）。',
      answer: -0.4, tol: 0.01, unit: 'π/a',
      go: { act: 'thermal-umklapp', label: '去读合成声子的波矢和群速度' },
      explain: '对。q₃ = 1.6 π/a − 2 π/a = −0.4 π/a。两个都向右的声子，撞完却向左走了：热流的方向反过来。',
      retry: '注意负号：1.6 − 2 = −0.4。'
    },
    {
      qid: 'umk-normal', concept: '倒逆过程', go: { act: 'thermal-normal', label: '去看两个小波矢的声子相撞' },
      prompt: '正常过程（N 过程）里两个声子相撞，结果是：',
      options: [
        { label: 'q₁ + q₂ 仍在第一布里渊区内，声子的总动量不变，热流方向不改变', correct: true, explain: '正确。' },
        { label: '必须减去一个倒格矢', correct: false, explain: '那是倒逆过程。' },
        { label: '两个声子全部消失', correct: false, explain: '这里讨论的是两个声子合成一个的三声子过程。' }
      ]
    },
    // ---------- 热传导（笔记 p32） ----------
    {
      qid: 'cond-fourier', concept: '热传导', go: { act: 'thermal-conduct', label: '去看温度沿棒怎么下降' },
      prompt: '热传导的傅里叶定律 j⃗ = −κ dT/dx。式子里的负号表示：',
      options: [
        { label: '热流沿着温度下降的方向流动', correct: true, explain: '正确。' },
        { label: '热导率 κ 是负的', correct: false, explain: 'κ 是正的；负号说的是热流和温度梯度方向相反。' },
        { label: '温度越高热流越小', correct: false, explain: '温度梯度越陡，热流越大。' }
      ]
    },
    {
      qid: 'cond-kinetic', concept: '热传导', type: 'numeric',
      prompt: '声子气体的热导率 κ = (1/3)C_v v̄ l̄。C_v = 1×10⁶ J/(m³·K)，v̄ = 6000 m/s，l̄ = 50 nm。κ 是多少 W/(m·K)？',
      answer: 100, tol: 2, unit: 'W/(m·K)',
      go: { act: 'thermal-conduct', label: '去读硅的真实数据：同样的公式反推平均自由程' },
      explain: '对。⅓ × 10⁶ × 6000 × 50×10⁻⁹ = 100 W/(m·K)。硅的室温实测 κ = 149 W/(m·K)，由这个公式反推 l̄ ≈ 46 nm，大约 85 个原子间距。',
      retry: '先把 50 nm 换成 50×10⁻⁹ m，再乘 ⅓。'
    },
    {
      qid: 'cond-mfp', concept: '热传导', go: { act: 'thermal-conduct', label: '去开关三种散射，看 κ 怎么变' },
      prompt: '声子的平均自由程由什么决定？',
      options: [
        { label: '声子和声子之间的碰撞，以及缺陷对声子的散射', correct: true, explain: '正确。碰撞越频繁，自由程越短，热导率越低。' },
        { label: '晶体的颜色', correct: false, explain: '和颜色无关。' },
        { label: '声子越多，自由程越长', correct: false, explain: '恰恰相反：声子越多，互相碰撞的机会越多，自由程越短。' }
      ]
    },
    {
      qid: 'cond-ballistic', concept: '热传导', go: { act: 'thermal-ballistic', label: '去把自由程调到比棒还长' },
      prompt: '声子的平均自由程 l 比棒长 L 还长时：',
      options: [
        { label: '热流取决于棒两端的温度差，而不是温度梯度', correct: true, explain: '正确。声子从一端直接飞到另一端，傅里叶定律不再成立。' },
        { label: '温度沿棒线性下降', correct: false, explain: '线性下降是碰撞频繁（扩散）的情形。' },
        { label: '没有热流', correct: false, explain: '热流照样有，只是不再正比于温度梯度。' }
      ]
    },
    {
      qid: 'cond-temp', concept: '热传导', go: { act: 'thermal-conduct', label: '去看右下角热导率随温度的曲线' },
      prompt: '高温下晶体的热导率随温度升高而下降，主要原因是：',
      options: [
        { label: '倒逆过程增多：声子间的碰撞更频繁，平均自由程变短', correct: true, explain: '正确。' },
        { label: '声速随温度升高变快', correct: false, explain: '声速变化不大。' },
        { label: '高温下声子变少了', correct: false, explain: '声子反而更多——正是它们互相碰撞得更厉害。' }
      ]
    },
    // ---------- 热膨胀（笔记 p33） ----------
    {
      qid: 'expand-cause', concept: '热膨胀', go: { act: 'thermal-expand', label: '去看势阱的不对称' },
      prompt: '热膨胀是由于什么引起的？',
      options: [
        { label: '原子间的非简谐作用：势阱左右不对称', correct: true, explain: '正确。' },
        { label: '原子受热后自己变大了', correct: false, explain: '原子的大小几乎不变，变的是平均间距。' },
        { label: '声子把原子撞远了', correct: false, explain: '根源是势能曲线的不对称；换成对称的抛物线，声子再多也没有热膨胀。' }
      ]
    },
    {
      qid: 'expand-sym', concept: '热膨胀', go: { act: 'thermal-expand-sym', label: '去换成抛物线试试' },
      prompt: '如果把原子间的势能换成对称的抛物线（严格的简谐近似），结果是：',
      options: [
        { label: '没有热膨胀：原子向左、向右偏移的机会一样多', correct: true, explain: '正确。每个能级上的平均位置都停在平衡位置，α = 0。' },
        { label: '膨胀得更厉害', correct: false, explain: '对称的势阱不产生膨胀。' },
        { label: '反而会收缩', correct: false, explain: '对称就意味着不偏不倚，平均位置不动。' }
      ]
    },
    {
      qid: 'expand-dir', concept: '热膨胀', go: { act: 'thermal-expand', label: '去把温度拖高，看原子往哪边挪' },
      prompt: '原子间势阱右边缓、左边陡。温度升高时，原子的平均位置：',
      options: [
        { label: '向右移动：在缓坡上走得慢、待得久', correct: true, explain: '正确。' },
        { label: '向左移动', correct: false, explain: '左边陡，原子在左边待的时间短。' },
        { label: '不动', correct: false, explain: '只有对称的抛物线才不动。' }
      ]
    },
    {
      qid: 'expand-zero', concept: '热膨胀', type: 'numeric',
      prompt: 'T → 0 时原子也停不下来（零点运动）。在模型里（长度以 1/α 计），基态原子的平均位置 ⟨x⟩ 是多少？保留三位小数。',
      answer: 0.027, tol: 0.001, unit: '1/α',
      go: { act: 'thermal-expand', label: '去把温度拖到 0，读平均位置' },
      explain: '对。⟨x⟩ = 0.027：势阱不对称，基态波函数也是不对称的，平均位置已经偏向右边一点。',
      retry: '把温度滑块拖到最左边，读「原子的平均位置 ⟨x⟩」。'
    },
    {
      qid: 'expand-al', concept: '热膨胀', type: 'numeric',
      prompt: '铝的线膨胀系数是 23.1×10⁻⁶ /K。一根铝棒升温 100 K，相对伸长 ΔL/L 是百分之几（保留三位小数）？',
      answer: 0.231, tol: 0.002, unit: '%',
      go: { act: 'thermal-expand', label: '去换材料、调升温，对比相对伸长' },
      explain: '对。23.1×10⁻⁶ × 100 = 2.31×10⁻³ = 0.231%。同样升温 100 K，殷钢只有 0.012%，所以精密仪器爱用殷钢。',
      retry: 'ΔL/L = α·ΔT，注意最后要乘 100 换成百分数。'
    }
  ],
  bloch: [
    {
      qid: 'approx-adiabatic', concept: '三大近似',
      prompt: '绝热近似的依据是什么？',
      go: { act: 'bloch-approx', label: '去打开第一道闸门，看离子不动了' },
      options: [
        { label: '原子核的质量比电子大得多、运动得慢，讨论电子问题时可以认为离子固定在瞬时位置上', correct: true, explain: '对。离子的运动比电子慢得多，电子的问题里可以先把离子当成不动的。' },
        { label: '电子和原子核之间没有相互作用', correct: false, explain: '作用一直都在，只是离子动得慢，可以当成不动。' },
        { label: '原子核永远静止，连热振动也没有', correct: false, explain: '离子仍在振动，只是讨论电子问题时把它固定在「瞬时位置」上。' },
        { label: '电子的质量可以忽略', correct: false, explain: '被「忽略」运动的是重的离子，不是电子。' }
      ]
    },
    {
      qid: 'approx-order', concept: '三大近似',
      prompt: '三大近似依次解决了什么？',
      go: { act: 'bloch-approx-all', label: '去把三道闸门全打开' },
      options: [
        { label: '绝热近似让离子不动 → 平均场近似把多电子变成单电子 → 周期场近似说单电子所在的势场是周期性的', correct: true, explain: '对。一步一步把 10²³ 个粒子的难题化成一个电子在周期势场中的方程。' },
        { label: '先算周期势，再把电子合并，最后让离子停下', correct: false, explain: '顺序反了：先绝热近似（离子不动），再平均场，最后才是周期场。' },
        { label: '三个近似互相独立，随便先做哪个都一样', correct: false, explain: '周期场说的是平均势的周期性，要先有平均场这一步。' },
        { label: '三大近似讨论的是晶格振动的频率', correct: false, explain: '那是第三章的绝热近似和简谐近似；这里是能带理论的出发点。' }
      ]
    },
    {
      qid: 'approx-mean', concept: '三大近似',
      prompt: '平均场近似用的是什么方法，把什么问题化成了什么问题？',
      go: { act: 'bloch-approx', label: '去打开第二道闸门，看红线消失' },
      options: [
        { label: 'Hartree 自洽场方法，把多电子问题转化为单电子问题', correct: true, explain: '对。每个电子在离子的势场和其他电子的平均势场中运动。' },
        { label: '微扰法，把晶体切成一个个原胞', correct: false, explain: '平均场近似的关键是「其他电子换成一个平均势」，用的是自洽场方法。' },
        { label: '变分法，把电子的质量换成有效质量', correct: false, explain: '有效质量是能带计算出来之后的事。' },
        { label: '绝热近似，把电子的温度降到零', correct: false, explain: '和温度无关。' }
      ]
    },
    {
      qid: 'approx-single', concept: '三大近似',
      prompt: '能带理论是一种什么近似的理论？',
      go: { act: 'bloch-approx-all', label: '去看最后的方程里有几个粒子' },
      options: [
        { label: '单电子近似：每个电子在离子势场和其他电子的平均势场中运动', correct: true, explain: '对。周期场近似再补一句：这个平均势是周期性的。' },
        { label: '多体理论：必须同时解所有电子的运动', correct: false, explain: '那样没法严格求解，所以要做单电子近似。' },
        { label: '经典理论：电子被当成经典小球', correct: false, explain: '单电子满足的还是薛定谔方程 [−(ħ²/2m)∇² + U(r)]ψ = Eψ。' },
        { label: '只适用于非晶态的理论', correct: false, explain: '恰恰相反：能带的形成不取决于晶态还是非晶态。' }
      ]
    },
    {
      qid: 'approx-amorphous', concept: '三大近似', type: 'numeric',
      prompt: '一条 240 个原子的链，原子位置随机偏离格点，乱度 δ = 0.4（以 a 计）。90% 的能级落在 −x 到 +x 之间，x 是多少？（保留两位小数）',
      answer: 2.37, tol: 0.05, unit: '',
      go: { act: 'bloch-approx-amorphous', label: '去读「90% 能级的范围」那一行' },
      explain: '对，−2.37 到 +2.37。原子排乱了，能级仍然聚成一条带，只是边沿变模糊、范围比整齐排列时（约 ±1.9）更宽。能带来自原子之间的相互作用，不取决于是否晶态。',
      retry: '在右侧读数里找「非晶链 δ = 0.4 a：90% 能级的范围」。'
    },
    {
      qid: 'bloch-form', concept: '布洛赫定理',
      prompt: '在周期势场中运动的单电子，波函数是什么形式？',
      go: { act: 'bloch-theorem', label: '去看被琥珀包络调制的波' },
      options: [
        { label: '调幅平面波：振幅不再是常数，而是随晶格的周期变化', correct: true, explain: '对。ψ(x) = e^(ikx)·u(x)，平面波因子乘一个周期函数。' },
        { label: '仍然是平面波，只是波长变短了', correct: false, explain: '周期势会让振幅在一个原胞到下一个原胞之间周期性振荡，不再是等幅的平面波。' },
        { label: '局限于某一个原子周围的波包', correct: false, explain: '布洛赫函数是共有化的，可以在整个晶体中运动。' },
        { label: '一条指数衰减的波', correct: false, explain: '没有衰减；振幅是周期性的。' }
      ]
    },
    {
      qid: 'bloch-phase', concept: '布洛赫定理',
      prompt: '布洛赫定理 ψ(r + Rₙ) = e^(ik·Rₙ)ψ(r) 说明了什么？',
      go: { act: 'bloch-theorem', label: '去比较两个白点的高度和 |ψ|² 的形状' },
      options: [
        { label: '不同原胞的对应点上，波函数只相差一个相位因子，电子出现的几率相同', correct: true, explain: '对。相位因子不影响波函数的大小，这是晶体周期性的反映。' },
        { label: '不同原胞里的波函数完全相同', correct: false, explain: '差一个相位因子 e^(ik·Rₙ)，一般并不相同。' },
        { label: '不同原胞里的波函数互相抵消', correct: false, explain: '它们的大小相同。' },
        { label: '波函数只在一个原胞里不为零', correct: false, explain: '每个原胞的对应点上都有值。' }
      ]
    },
    {
      qid: 'bloch-k', concept: '布洛赫定理',
      prompt: '布洛赫波函数里波矢 k 的物理意义是什么？',
      go: { act: 'bloch-theorem', label: '去拖圆上的相位点，读相位 ka' },
      options: [
        { label: '表示不同原胞之间电子波函数的相位变化，用来标志电子的状态', correct: true, explain: '对。k 是对应平移操作算符本征值的量子数；波函数和能量本征值都和 k 有关。' },
        { label: '就是电子的真实动量除以 ħ', correct: false, explain: '布洛赫函数不是动量本征函数，ħk 不是真实动量。' },
        { label: '晶格振动的频率', correct: false, explain: '这是电子波函数的量子数。' },
        { label: '原胞里原子的个数', correct: false, explain: '无关。' }
      ]
    },
    {
      qid: 'bloch-quasi', concept: '布洛赫定理',
      prompt: '为什么把 ħk 叫做「准动量」而不是动量？',
      go: { act: 'bloch-theorem-plane', label: '去换成常数 u(x)，对比平面波' },
      options: [
        { label: '布洛赫函数不是动量本征函数，ħk 不是真实动量；但讨论电子在外场中的运动、与声子光子的相互作用时，k 起着动量的作用', correct: true, explain: '对。它具有动量的量纲，所以叫准动量或晶体动量。' },
        { label: '因为 ħk 的单位不是动量的单位', correct: false, explain: '它有动量的量纲，只是不是真实动量。' },
        { label: '因为布洛赫函数是动量本征函数', correct: false, explain: '恰恰相反。只有 u(x) 为常数（平面波）时 k 才标志动量本征值。' },
        { label: '因为电子没有质量', correct: false, explain: '电子当然有质量。' }
      ]
    },
    {
      qid: 'bloch-factor', concept: '布洛赫定理',
      prompt: 'ψ(x) = e^(ikx)·u(x) 里两个因子各起什么作用？',
      go: { act: 'bloch-theorem', label: '去看青线和琥珀虚线的关系' },
      options: [
        { label: '平面波因子说明电子不局限于某个原子，可在整个晶体中运动（共有化电子）；周期函数只调制振幅，不影响行进波的特性', correct: true, explain: '对。u(x) 让波从一个原胞到下一个原胞作周期性振荡。' },
        { label: '周期函数让波衰减，平面波因子让它加速', correct: false, explain: '没有衰减也没有加速。' },
        { label: '两个因子都只和原子的振动有关', correct: false, explain: '这是电子波函数的结构。' },
        { label: '平面波因子把电子锁在原子上，周期函数让它跑开', correct: false, explain: '说反了。' }
      ]
    },
    {
      qid: 'bloch-phase-ka', concept: '布洛赫定理', type: 'numeric',
      prompt: '晶格常数 a = 1，波矢 k = 0.6 π/a。相邻两个原胞的对应点上，波函数的相位差 ka 是多少度？',
      answer: 108, tol: 1, unit: '°',
      go: { act: 'bloch-theorem', label: '去读相位 ka，或者拖 k 看它怎么变' },
      explain: '对。ka = 0.6π rad = 0.6 × 180° = 108°。拖动圆上的点，相位跟着变。',
      retry: 'π rad 对应 180°。'
    },
    {
      qid: 'judge-sin', concept: '布洛赫判定',
      prompt: '一维周期势场中电子的波函数满足布洛赫定理，晶格常数为 a。ψ(x) = sin(πx/a) 对应的波矢 k 是多少？',
      go: { act: 'bloch-judge', label: '去判定器里拖相位，让两条曲线重合' },
      options: [
        { label: 'e^(ika) = −1，k = ±π/a, ±3π/a, ±5π/a …', correct: true, explain: '对。ψ(x+a) = sin(πx/a + π) = −ψ(x)。' },
        { label: 'e^(ika) = 1，k = 0, ±2π/a …', correct: false, explain: '平移一个周期后波函数反号，不是不变。' },
        { label: 'e^(ika) = i，k = ±π/2a …', correct: false, explain: 'sin(θ + π) = −sin θ，相位因子是 −1。' },
        { label: '它不是布洛赫函数', correct: false, explain: 'sin(πx/a) = (e^(iπx/a) − e^(−iπx/a))/2i，是周期为 a 的布洛赫函数。' }
      ]
    },
    {
      qid: 'judge-icos', concept: '布洛赫判定',
      prompt: '同上，ψ(x) = i·cos(3πx/a) 对应的波矢 k 是多少？',
      go: { act: 'bloch-judge-icos', label: '去判定器里换成它试试' },
      options: [
        { label: 'e^(ika) = −1，k = ±π/a, ±3π/a, ±5π/a …', correct: true, explain: '对。ψ(x+a) = i·cos(3πx/a + 3π) = −ψ(x)。' },
        { label: 'e^(ika) = −i，k = ±3π/2a …', correct: false, explain: '相位移动的是 3π：cos(θ + 3π) = −cos θ。' },
        { label: 'e^(ika) = 1，k = 0, ±2π/a …', correct: false, explain: '平移一个周期后反号。' },
        { label: 'k = ±3π/a，而且只有这一个取值', correct: false, explain: '−1 对应的是一整族 k = ±π/a, ±3π/a, ±5π/a …，它们是同一个态。' }
      ]
    },
    {
      qid: 'judge-sum', concept: '布洛赫判定',
      prompt: '同上，ψ(x) = Σₙ f(x − na) 对应的波矢 k 是多少？',
      go: { act: 'bloch-judge-sum', label: '去判定器里换成它试试' },
      options: [
        { label: 'e^(ika) = 1，k = 0, ±2π/a, ±4π/a …', correct: true, explain: '对。把每个格点上的 f 搬过去叠加，本身就是一个周期函数：ψ(x+a) = ψ(x)。' },
        { label: 'e^(ika) = −1，k = ±π/a …', correct: false, explain: '平移一个周期后每项只是换了个编号，总和不变。' },
        { label: 'e^(ika) = i，k = ±π/2a …', correct: false, explain: '相位因子是 1。' },
        { label: '它不是布洛赫函数', correct: false, explain: '它满足 ψ(x+a) = ψ(x)，是 k = 0 的布洛赫函数。' }
      ]
    },
    {
      qid: 'judge-equivalent', concept: '布洛赫判定',
      prompt: 'sin(πx/a) 对应 k = π/a。那么 k = 3π/a 描述的是不是另一个态？',
      go: { act: 'bloch-judge', label: '去看「等价的还有 k ± 2π/a」' },
      options: [
        { label: '是同一个态：k 加上或减去 2π/a 的整数倍都等价，e^(ika) 不变', correct: true, explain: '对。e^(i3π) = e^(iπ) = −1。所以 k 只需要在第一布里渊区里取值。' },
        { label: '是另一个态，能量更高', correct: false, explain: 'e^(i3π) 和 e^(iπ) 都是 −1，对应同一个平移性质。' },
        { label: '是另一个态，波函数反号', correct: false, explain: '相位因子相同。' },
        { label: 'k 只能取 0', correct: false, explain: 'k 有一族等价的取值。' }
      ]
    },
    {
      qid: 'judge-mix', concept: '布洛赫判定',
      prompt: 'ψ(x) = sin(πx/a) + sin(2πx/a) 是周期为 a 的布洛赫函数吗？',
      go: { act: 'bloch-judge-mix', label: '去判定器里试试：怎么转相位都对不上' },
      options: [
        { label: '不是：它是两个 k 不同的布洛赫波的叠加，不再对应单独一个 k', correct: true, explain: '对。sin(πx/a) 平移后反号，sin(2πx/a) 平移后不变，没有同一个相位因子能让它们同时满足。' },
        { label: '是，k = π/a', correct: false, explain: '第二项平移后不反号。' },
        { label: '是，k = 2π/a', correct: false, explain: '第一项平移后反号。' },
        { label: '是，k = 3π/a', correct: false, explain: '两个分量需要的相位因子不一样。' }
      ]
    },
    {
      qid: 'nfe-cond', concept: '近自由电子近似',
      prompt: '近自由电子近似的适用条件是什么？',
      go: { act: 'bloch-nfe', label: '去看抛物线只在区边界被拉开' },
      options: [
        { label: '周期势随位置的变化很小，电子的平均动能比势能的绝对值大得多；把自由电子当零级近似，周期势当微扰', correct: true, explain: '对。也叫弱周期场近似：电子几乎自由，在周期势场中自由移动。' },
        { label: '原子间距很大，电子被原子牢牢束缚', correct: false, explain: '那是紧束缚近似。' },
        { label: '电子之间完全没有相互作用', correct: false, explain: '相互作用已经由平均场近似处理掉了。' },
        { label: '温度很高，电子可以自由移动', correct: false, explain: '和温度无关。' }
      ]
    },
    {
      qid: 'nfe-gap', concept: '近自由电子近似', type: 'numeric',
      prompt: '弱周期势 V(x) = 2V₁cos(2πx/a) + …，其中 V₁ = 0.4（能量单位 ħ²/2ma²）。区边界 k = π/a 处张开的禁带宽度是多少？',
      answer: 0.8, tol: 0.03, unit: '',
      go: { act: 'bloch-nfe', label: '去读红色缺口，再和 2|V₁| 比' },
      explain: '对。E_g = 2|V₁| = 0.8。数值解和平面波展开的结果一致。',
      retry: '区边界的禁带宽度是 V₁ 的两倍。'
    },
    {
      qid: 'nfe-where', concept: '近自由电子近似',
      prompt: '近自由电子的能谱在哪里发生能量跃变（张开禁带）？',
      go: { act: 'bloch-nfe-strong', label: '去看彩线在哪里断开' },
      options: [
        { label: '在布里渊区边界 k = ±π/a, ±2π/a … 处，宽度 2|V₁|, 2|V₂| …；其余地方和自由电子的抛物线接近', correct: true, explain: '对。自由电子的能谱是抛物线 E = ħ²k²/2m，只在区边界被微扰拉开。' },
        { label: '在 k = 0 处张开一个禁带', correct: false, explain: 'k = 0 附近能谱和自由电子接近。' },
        { label: '整条抛物线都变成一条直线', correct: false, explain: '只有区边界受影响。' },
        { label: '只在 k = 2π/a 处', correct: false, explain: '每个区边界都会张开，宽度由对应的傅里叶分量决定。' }
      ]
    },
    {
      qid: 'nfe-stand', concept: '近自由电子近似',
      prompt: '区边界 k = π/a 处的禁带是怎么来的？',
      go: { act: 'bloch-nfe-strong', label: '去看两个驻波的电荷分布' },
      options: [
        { label: '两列反向传播的波在区边界一样强，叠加成两个驻波：电荷堆在离子上的能量低，堆在离子之间的能量高，两者之差就是禁带', correct: true, explain: '对。在区边界上两列波满足布拉格条件 2a = λ，发生强烈的布拉格反射。' },
        { label: '电子被原子核吸收了', correct: false, explain: '电子还在，只是那两个能量之间没有任何允许的状态。' },
        { label: '因为声子把电子散射走了', correct: false, explain: '这里讨论的是静态周期势，和声子无关。' },
        { label: '因为 k 在区边界只能是零', correct: false, explain: 'k = π/a 不是零。' }
      ]
    },
    {
      qid: 'nfe-v2', concept: '近自由电子近似', type: 'numeric',
      prompt: 'V₁ = 0.4、V₂ = 0.5。第二个区边界 k = 2π/a 处的禁带宽度约是多少？',
      answer: 1.0, tol: 0.05, unit: '',
      go: { act: 'bloch-nfe-v2', label: '去把 V₂ 调到 0.5，读 k = 2π/a 的禁带' },
      explain: '对。第二个禁带 ≈ 2|V₂| = 1.0，数值解给的是 1.02。',
      retry: '第 n 个区边界的禁带是 2|Vₙ|。'
    },
    {
      qid: 'tb-cond', concept: '紧束缚近似',
      prompt: '紧束缚近似的适用条件是什么？',
      go: { act: 'bloch-tb', label: '去看一排原子的轨道交叠' },
      options: [
        { label: '晶体中原子间距较大，原子对电子有相当强的束缚作用；把孤立原子当零级近似，其他原子的影响当微扰', correct: true, explain: '对。电子的行为和孤立原子中的电子相似。' },
        { label: '周期势很弱，电子几乎是自由的', correct: false, explain: '那是近自由电子近似。' },
        { label: '晶体里的原子可以自由移动', correct: false, explain: '原子在格点上，电子被束缚在原子附近。' },
        { label: '温度极高，原子全部电离', correct: false, explain: '和温度无关。' }
      ]
    },
    {
      qid: 'tb-method', concept: '紧束缚近似',
      prompt: '紧束缚近似把微扰后的波函数写成 N 个简并态的线性组合，用原子的波函数 ψ(r − R_l) 组合成晶体中共有化电子的波函数。这种方法叫什么？',
      go: { act: 'bloch-tb', label: '去看一个原子能级怎么变成 N 条' },
      options: [
        { label: '原子轨道线性组合法', correct: true, explain: '对。一个原子能级演变成一个相应的能带。' },
        { label: '平面波展开法', correct: false, explain: '那是近自由电子的做法。' },
        { label: '赝势法', correct: false, explain: '赝势法、正交化平面波、原胞法、k·p 微扰法是能带计算的其他方法。' },
        { label: '马德隆常数法', correct: false, explain: '那是离子晶体结合能里的方法。' }
      ]
    },
    {
      qid: 'tb-levels', concept: '紧束缚近似',
      prompt: '一个原子能级在晶体中演变成一条能带，这条带里有多少个能级？',
      go: { act: 'bloch-tb-many', label: '去把原子数拉到 200，看能级挤成带' },
      options: [
        { label: 'N 个：对应一个能级，k 有 N 个取值；原子数极大时形成连续分布的能量带', correct: true, explain: '对。真实晶体 N ~ 10²²，相邻能级间距约 10⁻²² eV，已经分不开。' },
        { label: '只有 1 个', correct: false, explain: '那还是孤立原子的能级。' },
        { label: '2 个：一个带底一个带顶', correct: false, explain: '带底和带顶之间有 N 条分立的能级。' },
        { label: '无限多个连续的能级', correct: false, explain: '是 N 个分立能级，N 极大时才「看作」连续。' }
      ]
    },
    {
      qid: 'tb-sc', concept: '紧束缚近似', type: 'numeric',
      prompt: '简单立方晶体中由原子 s 态形成的能带 E = εₛ − J₀ − 2J₁(cos k₁a + cos k₂a + cos k₃a)。J₁ = 1 时，X 点 k = (π/a, 0, 0) 的能量 E − (εₛ − J₀) 等于多少？',
      answer: -2, tol: 0.01, unit: '',
      go: { act: 'bloch-tb-x', label: '去把琥珀点挪到 X 点读一读' },
      explain: '对。cos π + cos 0 + cos 0 = 1，所以是 −2J₁。',
      retry: 'X 点：cos k₁a = −1，另两个是 +1。'
    },
    {
      qid: 'tb-width', concept: '紧束缚近似', type: 'numeric',
      prompt: '同一条简单立方 s 带（J₁ = 1）：带宽 = E_R − E_Γ 等于多少？',
      answer: 12, tol: 0.01, unit: '',
      go: { act: 'bloch-tb-r', label: '去读能量标尺两端的 Γ 和 R' },
      explain: '对。Γ 点 −6J₁，R 点 +6J₁，带宽 12J₁。',
      retry: 'Γ 点三个余弦都是 1，R 点三个都是 −1。'
    },
    {
      qid: 'tb-gamma', concept: '紧束缚近似',
      prompt: '简立方 s 带在 Γ 点 k = (0, 0, 0) 的能量是多少？',
      go: { act: 'bloch-tb-gamma', label: '去把琥珀点挪到 Γ 点' },
      options: [
        { label: 'εₛ − J₀ − 6J₁，是带底', correct: true, explain: '对。J₁ > 0，Γ 点最低；R 点 εₛ − J₀ + 6J₁ 最高。' },
        { label: 'εₛ − J₀ + 6J₁，是带顶', correct: false, explain: '那是 R 点。' },
        { label: 'εₛ − J₀ − 2J₁', correct: false, explain: '那是 X 点。' },
        { label: '0', correct: false, explain: '三个余弦都是 1，是 −6J₁。' }
      ]
    },
    {
      qid: 'tb-p', concept: '紧束缚近似',
      prompt: '原子的 p 能级是三度简并的，在晶体中它会怎样？',
      go: { act: 'bloch-tb', label: '去看一个能级怎样变成一条带' },
      options: [
        { label: '分裂成几个新的能带，称为 p 能带', correct: true, explain: '对。相邻的能带之间也可能出现能隙。' },
        { label: '保持不分裂，仍然是一个能级', correct: false, explain: '原子间相互作用会让它分裂。' },
        { label: '变成一条没有宽度的线', correct: false, explain: '简并度被解除后形成能带。' },
        { label: '消失不见', correct: false, explain: '能级不会消失，只会分裂成带。' }
      ]
    },
    {
      qid: 'bridge-same', concept: '两种近似的异同',
      prompt: '近自由电子近似和紧束缚近似的相同点是什么？',
      go: { act: 'bloch-bridge', label: '去看同一个周期势的强弱两端' },
      options: [
        { label: '研究的都是单电子（非简并）问题，都把次要的相互作用当微扰处理', correct: true, explain: '对。不同点在出发点：一个从自由电子出发加周期势，一个从原子轨道出发加交叠。' },
        { label: '两者都只适用于绝缘体', correct: false, explain: '适用对象不同：简单金属 vs 过渡金属内层电子。' },
        { label: '两者得到的能带宽度一定相同', correct: false, explain: '同一个周期势从弱到强，带宽和禁带的比例变化很大。' },
        { label: '两者都把离子当成可以自由运动的', correct: false, explain: '离子早已由绝热近似固定。' }
      ]
    },
    {
      qid: 'bridge-nfe-use', concept: '两种近似的异同',
      prompt: '近自由电子模型得到的结果，可以作为什么的粗略近似？',
      go: { act: 'bloch-bridge', label: '去把 V₁ 拖到很弱' },
      options: [
        { label: '简单金属 Na、K、Al', correct: true, explain: '对。晶格势很弱，晶体电子的行为像自由电子。' },
        { label: '过渡金属的 3d 能带', correct: false, explain: '那是紧束缚模型的结果。' },
        { label: '离子晶体中的离子实', correct: false, explain: '离子实不参与能带。' },
        { label: '半导体里的空穴', correct: false, explain: '空穴是价带顶附近的概念。' }
      ]
    },
    {
      qid: 'bridge-tb-use', concept: '两种近似的异同',
      prompt: '紧束缚模型得到的结果，可以作为什么的粗略近似？',
      go: { act: 'bloch-bridge-strong', label: '去把 V₁ 拖到很强，看电荷锁在原子周围' },
      options: [
        { label: '固体中过渡金属的内层电子的能带，例如 3d 能带', correct: true, explain: '对。周期势很强，晶格电子基本围绕一个固定原子运动，与相邻原子的相互作用很弱。' },
        { label: '简单金属 Na、K、Al 的价电子', correct: false, explain: '那是近自由电子模型的结果。' },
        { label: '真空中的自由电子', correct: false, explain: '紧束缚近似恰恰相反：电子被束缚在原子附近。' },
        { label: '半导体里的光子', correct: false, explain: '光子不是电子的能带问题。' }
      ]
    },
    {
      qid: 'bridge-ratio', concept: '两种近似的异同',
      prompt: '同一个周期势 V₁ 调得很弱时（近自由电子），最低一条带的电荷分布和能带是什么样？',
      go: { act: 'bloch-bridge', label: '去看左边的电荷铺满整个晶体' },
      options: [
        { label: '电荷在整个晶体里铺开，电子几乎是自由的；带宽由动能决定（约 π²/2），禁带只有 2V₁', correct: true, explain: '对。V₁ 调强以后反过来：电荷锁在原子周围，带变窄、禁带变宽。' },
        { label: '电荷锁在原子周围，带很窄', correct: false, explain: '那是势很强（紧束缚）的情形。' },
        { label: '没有禁带', correct: false, explain: '只要周期势不为零，区边界就有 2|V₁| 的禁带。' },
        { label: '电荷全部跑到晶体外面', correct: false, explain: '电荷仍分布在晶体里。' }
      ]
    },
    {
      qid: 'dos-def', concept: '能态密度与费米面',
      prompt: '能态密度 N(E) 的定义是什么？',
      go: { act: 'bloch-dos', label: '去看琥珀窗口：ΔZ 除以 ΔE' },
      options: [
        { label: 'N(E) = lim(ΔE→0) ΔZ/ΔE，表示能带中单位能量间隔内的电子能态数', correct: true, explain: '对。ΔZ 是能量间隔 ΔE 里的态数。' },
        { label: '单位体积里的原子数', correct: false, explain: '它数的是能量，不是空间。' },
        { label: '电子出现在某一点的几率', correct: false, explain: '那是 |ψ|²。' },
        { label: '单位频率里的声子数', correct: false, explain: '那是第三章的模式密度；这里是电子的态密度。' }
      ]
    },
    {
      qid: 'dos-fermi', concept: '能态密度与费米面',
      prompt: '费米面是什么？',
      go: { act: 'bloch-dos-low', label: '去看 k 空间里亮线围出的形状' },
      options: [
        { label: 'k 空间中被电子占据和没被占据的态的分界面', correct: true, explain: '对。自由电子中费米面是球，只有费米面附近的电子才参与热跃迁。' },
        { label: '晶体的上表面', correct: false, explain: '它是 k 空间里的等能面，不是真实空间的表面。' },
        { label: '费米温度下声子的等频面', correct: false, explain: '和声子无关。' },
        { label: '第一条能带和第二条能带的交线', correct: false, explain: '它是能量等于费米能级的等能面。' }
      ]
    },
    {
      qid: 'dos-free', concept: '能态密度与费米面',
      prompt: '自由电子的费米面是什么形状？哪些电子参与热跃迁（输运）过程？',
      go: { act: 'bloch-dos-low', label: '去把 E_F 拖到带底附近，看亮点像不像球' },
      options: [
        { label: '球形；只有费米面附近的电子才参与热跃迁，它决定着晶体的各种物理性质', correct: true, explain: '对。填充很少时，简立方 s 带的费米面也接近一个球。' },
        { label: '立方体；所有电子都参与', correct: false, explain: '等能面 E(k) = 常数在 k = 0 附近近似是球。' },
        { label: '一条直线；只有带底的电子参与', correct: false, explain: '参与的是费米面附近的电子。' },
        { label: '没有费米面，因为电子是自由的', correct: false, explain: '自由电子也有费米面，是球面。' }
      ]
    },
    {
      qid: 'dos-1d', concept: '能态密度与费米面',
      prompt: '一维紧束缚带的态密度 N(E) = 1/(π√(4t² − E²))，在带边 E = ±2t 附近怎样？',
      go: { act: 'bloch-dos-1d', label: '去切到一维带，看直方图两头' },
      options: [
        { label: '发散：色散曲线在带边最平，很多 k 点挤在同一能量上', correct: true, explain: '对。和一维晶格的模式密度在 ωm 处发散是同一个道理。' },
        { label: '降为零，带边没有态', correct: false, explain: '带边处态最密。' },
        { label: '是一个常数', correct: false, explain: '一维带的态密度强烈依赖能量。' },
        { label: '和三维一样按 √(E − E底) 变化', correct: false, explain: '那是三维抛物线带底的行为。' }
      ]
    },
    {
      qid: 'dos-half', concept: '能态密度与费米面', type: 'numeric',
      prompt: '简立方 s 带 E = −2J₁(cos k₁a + cos k₂a + cos k₃a)，J₁ = 1。费米能级取 E_F = 0 时，E_F 以下占了百分之几的态？',
      answer: 50, tol: 1, unit: '%',
      go: { act: 'bloch-dos', label: '去读 E_F = 0 时的占据比例' },
      explain: '对。这条带上下对称：k 加上 (π/a, π/a, π/a) 就把 E 变成 −E，所以一半的态在 0 以下。',
      retry: '想一想：把每个 k 都挪到对面（k → k + π/a），能量变成什么？'
    },
    {
      qid: 'full-why', concept: '满带不导电',
      prompt: '为什么满带中的电子不起导电作用？',
      go: { act: 'bloch-full', label: '去把填充拉到 100%，再加电场' },
      options: [
        { label: '外电场使所有电子的 k 同步移动，布里渊区首尾相接，满带的分布不变，电子速度成对抵消', correct: true, explain: '对。外电场不能改变电子在满带中的分布。' },
        { label: '满带里没有电子', correct: false, explain: '满带里每个态上都有电子。' },
        { label: '满带里的电子被原子核锁住了', correct: false, explain: '电子是共有化的，问题出在分布不能改变。' },
        { label: '满带里的电子速度都是零', correct: false, explain: '每个电子的速度一般不为零，只是总和为零。' }
      ]
    },
    {
      qid: 'full-pauli', concept: '满带不导电',
      prompt: '满带中的电子能不能跳到同一能带中较高的能级？',
      go: { act: 'bloch-full', label: '去看 16 个 k 点全被占满的环' },
      options: [
        { label: '不能随意转移：受泡利不相容原理限制，一个电子转移必有另一个反向转移，总效果与没有转移一样', correct: true, explain: '对。所以外电场不能改变电子在满带中的分布。' },
        { label: '能，所以满带导电', correct: false, explain: '较高的能级已经被占满了。' },
        { label: '能，但只会向高能级转移', correct: false, explain: '泡利原理不允许。' },
        { label: '只要温度够高就能', correct: false, explain: '这里说的是同一能带内部的转移。' }
      ]
    },
    {
      qid: 'full-half', concept: '满带不导电',
      prompt: '半满的能带加上电场会怎样？',
      go: { act: 'bloch-full-half', label: '去把填充调到 50% 再加电场' },
      options: [
        { label: '电子能进入同一能带中未被填充的较高能级，分布偏向一边，有净电流', correct: true, explain: '对。这样的未满带就是导带，有导电作用。' },
        { label: '和满带一样，平均速度始终为零', correct: false, explain: '未满带挪动后分布不再对称。' },
        { label: '电子全部跑到导带外面去', correct: false, explain: '电子仍在同一能带里。' },
        { label: '电场对半满带没有作用', correct: false, explain: '电场让每个电子的 k 都在挪。' }
      ]
    },
    {
      qid: 'names-full', concept: '能带的叫法',
      prompt: '晶体中最低能带的各个能级都被电子填满，这样的能带叫什么？',
      go: { act: 'bloch-names', label: '去把带 1 填满看它的名字' },
      options: [
        { label: '满带', correct: true, explain: '对。被电子占满的价带也是满带，这时它是价带中能量最高的。' },
        { label: '空带', correct: false, explain: '空带是一个电子都没有的能带。' },
        { label: '导带', correct: false, explain: '导带是没有被电子完全填满的能带。' },
        { label: '禁带', correct: false, explain: '禁带是两个相邻能带之间的间隔。' }
      ]
    },
    {
      qid: 'names-gap', concept: '能带的叫法',
      prompt: '两个相邻能带之间的间隔叫什么？其中有没有电子的态？',
      go: { act: 'bloch-names', label: '去看两条带之间的红色一段' },
      options: [
        { label: '禁带；禁带中不存在电子的态，它的宽度对晶体的导电性起重要作用', correct: true, explain: '对。绝缘体、导体、半导体的区别就在这里。' },
        { label: '导带；里面全是自由电子', correct: false, explain: '导带是一条能带，不是间隔。' },
        { label: '禁带；里面挤满了电子', correct: false, explain: '禁带中没有电子的态。' },
        { label: '价带；里面是价电子', correct: false, explain: '价带是一条有电子的能带。' }
      ]
    },
    {
      qid: 'names-empty', concept: '能带的叫法',
      prompt: '空带在什么情况下会变成导带？',
      go: { act: 'bloch-names-semi', label: '去给带 2 放一点电子，看名字怎么变' },
      options: [
        { label: '有被激发的电子进入空带时，空带就变成了导带', correct: true, explain: '对。比如半导体受热或光照后，电子跳到上面的空带里。' },
        { label: '空带永远是空带', correct: false, explain: '一旦有电子进入，它就是导带。' },
        { label: '只有温度降到 0 K 才会', correct: false, explain: '0 K 时电子反而不会被激发上去。' },
        { label: '空带把电子全部让给价带时', correct: false, explain: '空带里本来就没有电子。' }
      ]
    },
    {
      qid: 'names-valence', concept: '能带的叫法',
      prompt: '关于价带，下面哪种说法是对的？',
      go: { act: 'bloch-names', label: '去换一换三条带里的电子' },
      options: [
        { label: '由价电子能级分裂而形成，通常是能量最高的（有电子的）能带；可能被填满成为满带，也可能没填满', correct: true, explain: '对。绝缘体里价电子刚好填满最低的一系列能带，最上边的满带就是价带。' },
        { label: '价带一定是空的', correct: false, explain: '价带由价电子填充。' },
        { label: '价带一定没填满', correct: false, explain: '它可能是满带，也可能是不满带或半满带。' },
        { label: '价带就是禁带', correct: false, explain: '禁带里不存在电子的态，价带里有。' }
      ]
    },
    {
      qid: 'names-cond', concept: '能带的叫法',
      prompt: '导带的定义是什么？',
      go: { act: 'bloch-names-semi', label: '去给带 2 放一半电子' },
      options: [
        { label: '没有被电子完全填满的能带；外电场下电子可以进入同一能带中未被填充的较高能级，所以有导电作用', correct: true, explain: '对。导带中的电子具有导电作用。' },
        { label: '被电子完全填满的能带', correct: false, explain: '填满的带不导电。' },
        { label: '两个能带之间的间隔', correct: false, explain: '那是禁带。' },
        { label: '只有金属才有的能带', correct: false, explain: '半导体受激发后空带里进了电子，也成了导带。' }
      ]
    },
    // 占位：近自由电子禁带的推导在能带理论页内进行，答题记录挂在这个 qid 上
    { qid: 'bloch-derive-nfe', concept: '近自由电子推导', type: 'inmodule', prompt: '推导闯关：近自由电子的禁带' }
  ],

  semi: [
    {
      qid: 'solid-resist', concept: '能带结构与导电性',
      prompt: '按电阻率，导体、绝缘体、半导体怎么划分？',
      go: { act: 'semi-solid', label: '去看电阻率标尺上的三条色带' },
      options: [
        { label: '导体在 10⁻⁸ Ω·m 以下，绝缘体在 10⁸ Ω·m 以上，半导体介于两者之间', correct: true, explain: '对。这是数量级上的分界：铜、锗、硅、玻璃大约各差十个数量级。' },
        { label: '导体在 10⁸ Ω·m 以上，绝缘体在 10⁻⁸ Ω·m 以下', correct: false, explain: '说反了：导体电阻率很小。' },
        { label: '三者的电阻率差不多，只是温度不同', correct: false, explain: '相差许多个数量级。' },
        { label: '半导体电阻率为零', correct: false, explain: '电阻率为零的是超导体。' }
      ]
    },
    {
      qid: 'solid-li', concept: '能带结构与导电性',
      prompt: '金属 Li（电子排布 1s²2s¹）为什么能导电？',
      go: { act: 'semi-solid-li', label: '去看锂的能带只填了一半' },
      options: [
        { label: '每个原子只有一个价电子，只能填满半个能带；不满带中的电子导电，是电子导电型导体', correct: true, explain: '对。这是导体能带结构的第一种形式：价带只填充了部分电子。' },
        { label: '价带被电子填满了', correct: false, explain: '一个价电子只能填满半个能带。' },
        { label: '锂里面没有电子', correct: false, explain: '有价电子，只是没填满带。' },
        { label: '靠空穴导电', correct: false, explain: '靠的是不满带里的电子。' }
      ]
    },
    {
      qid: 'solid-mg', concept: '能带结构与导电性',
      prompt: '二价金属 Mg（1s²2s²2p⁶3s²）的两个价电子正好把价带填满，为什么它还是导体？',
      go: { act: 'semi-solid-mg', label: '去看镁的两条带交叠' },
      options: [
        { label: '价带和上面的空带交叠：电子分摊在两条带里，两条都没填满', correct: true, explain: '对。笔记在这里直接写了结论；补上原因是能带交叠。空穴贡献大时是空穴导电型，电子贡献大时是电子导电型。' },
        { label: '镁的价带其实是空的', correct: false, explain: '3s 带本来可以填满。' },
        { label: '满带本身就能导电', correct: false, explain: '满带不导电。' },
        { label: '因为温度很高', correct: false, explain: '和温度无关，是能带结构决定的。' }
      ]
    },
    {
      qid: 'solid-forms', concept: '能带结构与导电性',
      prompt: '导体的能带结构有哪三种形式？',
      go: { act: 'semi-solid-na', label: '去依次点锂、镁、钠，看三种形式' },
      options: [
        { label: '价带没填满；价带是满带但与上面的空带交叠；价带没填满，同时与邻近的空带交叠', correct: true, explain: '对。分别对应 Li、Mg 这样的二价金属、Na、K、Cu、Al、Ag。' },
        { label: '价带全满、全空、半空', correct: false, explain: '全满不导电。' },
        { label: '只有「价带没填满」一种', correct: false, explain: '二价金属的价带是满的，照样导电。' },
        { label: '禁带很宽、很窄、为零', correct: false, explain: '那是绝缘体、半导体、零带隙半导体的区别。' }
      ]
    },
    {
      qid: 'solid-insulator', concept: '能带结构与导电性',
      prompt: '绝缘体的禁带宽度 E_g 大约是多少？',
      go: { act: 'semi-solid-nacl', label: '去看氯化钠的禁带有多宽' },
      options: [
        { label: '约 5 ~ 10 eV，一般温度下满带中的电子很难被激发越过禁带', correct: true, explain: '对。大多数离子晶体都是绝缘体。' },
        { label: '约 0.1 ~ 1.5 eV', correct: false, explain: '那是半导体的禁带宽度。' },
        { label: '等于零', correct: false, explain: '带隙为零的是 α-Sn 这样的零带隙半导体。' },
        { label: '和金属一样没有禁带', correct: false, explain: '绝缘体的禁带很宽。' }
      ]
    },
    {
      qid: 'solid-semi', concept: '能带结构与导电性',
      prompt: '半导体的禁带宽度大约是多少？T = 0 K 时它的能带结构像什么？',
      go: { act: 'semi-solid', label: '去看硅的禁带，和氯化钠比一比' },
      options: [
        { label: '约 0.1 ~ 1.5 eV；T = 0 K 时能带结构与绝缘体相似，只是禁带很窄', correct: true, explain: '对。差别只在禁带宽度：窄禁带在室温下就能被热激发跨过去一点点。' },
        { label: '约 5 ~ 10 eV；T = 0 K 时和导体相似', correct: false, explain: '那是绝缘体的禁带。' },
        { label: '等于零；和金属一样', correct: false, explain: '零带隙的是 α-Sn。' },
        { label: '没有禁带', correct: false, explain: '半导体有禁带，只是窄。' }
      ]
    },
    {
      qid: 'solid-thermal', concept: '能带结构与导电性',
      prompt: 'T > 0 K 时半导体靠什么导电？',
      go: { act: 'semi-solid-hot', label: '去把温度拉高，看电子跑到上面那条带' },
      options: [
        { label: '热激发把价带顶的电子送到空带，空带成为导带，同时在满带中产生空穴；电子和空穴都形成电流', correct: true, explain: '对。外加电场后电子和空穴从低能级跃迁到较高能级，所以半导体具有导电性。' },
        { label: '只靠导带里的电子，满带里什么也没留下', correct: false, explain: '电子走后在价带里留下空穴，空穴也导电。' },
        { label: '只靠空穴，电子不参与', correct: false, explain: '电子和空穴都参与。' },
        { label: '靠离子在晶体里移动', correct: false, explain: '离子由绝热近似看成不动的。' }
      ]
    },
    {
      qid: 'solid-nacl', concept: '能带结构与导电性',
      prompt: 'NaCl 晶体为什么是绝缘体？',
      go: { act: 'semi-solid-nacl', label: '去看氯化钠：两条满带之间隔着很宽的禁带' },
      options: [
        { label: 'Na⁺ 最外层的 2p 和 Cl⁻ 最外层的 3p 都已被电子填满，最高满带与空带之间是很宽的禁带', correct: true, explain: '对。Na 失去 3s¹ 电子成 Na⁺（1s²2s²2p⁶），Cl 得到电子成 Cl⁻（1s²2s²2p⁶3s²3p⁶），最外层都是满的。' },
        { label: 'NaCl 里没有电子', correct: false, explain: '有电子，而且最外层都填满了。' },
        { label: 'NaCl 的禁带宽度为零', correct: false, explain: '它的禁带很宽，约 5 ~ 10 eV。' },
        { label: '因为 Cl⁻ 会把电子全部交给 Na⁺', correct: false, explain: '转移一个电子之后，两个离子的最外层都恰好填满，这正是它是绝缘体的原因。' }
      ]
    },
    {
      qid: 'solid-zero', concept: '能带结构与导电性',
      prompt: '零带隙半导体 α-Sn（灰锡）的特点是什么？',
      go: { act: 'semi-solid-sn', label: '去把禁带拖到 0，或者点灰锡' },
      options: [
        { label: '带隙宽度为零：导带底和价带顶在 k 空间同一点相接触', correct: true, explain: '对。实验上两条带只重叠几个 meV，所以也常被叫作半金属。' },
        { label: '禁带宽度约为 5 eV', correct: false, explain: '那是绝缘体。' },
        { label: '它没有导带', correct: false, explain: '导带底和价带顶正好碰在一起。' },
        { label: '它只能在 0 K 存在', correct: false, explain: '灰锡在 13.2 °C 以下稳定，是白锡的同素异形体。' }
      ]
    },
    {
      qid: 'solid-measure', concept: '能带结构与导电性',
      prompt: '半导体的带隙宽度和类别（直接还是间接），可以用什么办法测定？',
      go: { act: 'semi-absorb', label: '去用光子打一打，找吸收边' },
      options: [
        { label: '通过本征光吸收来测定；也可以用电导率随温度的变化来测定', correct: true, explain: '对。吸收边的位置给出带隙宽度；吸收边附近吸收的强弱变化方式能区分直接和间接带隙。' },
        { label: '只能用 X 射线衍射', correct: false, explain: '衍射测的是晶体结构，不是带隙。' },
        { label: '用天平称一下质量', correct: false, explain: '和带隙无关。' },
        { label: '没有办法测', correct: false, explain: '光吸收和电导率都能测。' }
      ]
    },
    {
      qid: 'abs-cond', concept: '本征光吸收',
      prompt: '发生本征光吸收的条件是什么？',
      go: { act: 'semi-absorb', label: '去把光子能量调到带隙以下试试' },
      options: [
        { label: '光子的能量满足 ħω ≥ E_g', correct: true, explain: '对。光照把价带顶的电子激发到导带，形成电子–空穴对，光子至少要付这么多能量。' },
        { label: '光子的能量越大越好，没有下限', correct: false, explain: '下限就是 E_g。' },
        { label: 'ħω ≤ E_g', correct: false, explain: '说反了。' },
        { label: '只要光照的时间够长，多小的光子都行', correct: false, explain: '单个光子能量不够就不能被本征吸收。' }
      ]
    },
    {
      qid: 'abs-limit', concept: '本征光吸收', type: 'numeric',
      prompt: 'Si 的带隙 E_g = 1.12 eV。本征吸收限 λ₀ = 2πħc/E_g 是多少 nm？（hc = 1240 eV·nm）',
      answer: 1107, tol: 15, unit: 'nm',
      go: { act: 'semi-absorb-edge', label: '去把波长拖到吸收边上读一读' },
      explain: '对。λ₀ = 1240 / 1.12 ≈ 1107 nm，在红外。所以硅对可见光不透明，对红外光透明。',
      retry: 'λ₀ = hc/E_g，hc 取 1240 eV·nm。'
    },
    {
      qid: 'abs-gaas', concept: '本征光吸收', type: 'numeric',
      prompt: 'GaAs 的带隙是 1.42 eV。它的本征吸收限是多少 nm？（hc = 1240 eV·nm，允许 ±10 nm）',
      answer: 873, tol: 10, unit: 'nm',
      go: { act: 'semi-absorb-gaas', label: '去换成砷化镓，找吸收边' },
      explain: '对。1240 / 1.42 ≈ 873 nm，也在红外。带隙越宽，吸收限的波长越短。',
      retry: '1240 除以 1.42。'
    },
    {
      qid: 'abs-silicon', concept: '本征光吸收',
      prompt: '硅片对可见光不透明，对红外光却是透明的。为什么？',
      go: { act: 'semi-absorb-ir', label: '去把波长拖到红外，看光子穿过硅片' },
      options: [
        { label: '红外光子的能量小于 Si 的带隙 1.12 eV，不满足 ħω ≥ E_g，不被本征吸收', correct: true, explain: '对。波长大于吸收限 1107 nm 的光都能穿过去。' },
        { label: '红外光的温度太高，把硅烧穿了', correct: false, explain: '和温度无关。' },
        { label: '红外光在硅里跑得更快', correct: false, explain: '关键是光子能量够不够跨越带隙。' },
        { label: '硅对任何光都透明', correct: false, explain: '可见光的光子能量大于 1.12 eV，会被吸收。' }
      ]
    },
    {
      qid: 'abs-define', concept: '本征光吸收',
      prompt: '「本征吸收限（吸收边）」指的是什么？',
      go: { act: 'semi-absorb-edge', label: '去看光谱条上的琥珀色分界线' },
      options: [
        { label: '发生本征光吸收的最大光波长，λ₀ = 2πħc/E_g', correct: true, explain: '对。波长比它长的光子能量不够，不被吸收。' },
        { label: '能被吸收的最短波长', correct: false, explain: '波长越短光子能量越大，都能被吸收，没有下限。' },
        { label: '半导体发光的最长波长', correct: false, explain: '那是复合发光的能量，约等于带隙。' },
        { label: '材料的厚度', correct: false, explain: '它是波长，由带隙决定。' }
      ]
    },
    {
      qid: 'ind-direct', concept: '直接与间接带隙',
      prompt: '直接带隙半导体（GaAs、ZnSb）的本征吸收是怎样的跃迁？',
      go: { act: 'semi-indirect', label: '去看砷化镓里竖直的箭头' },
      options: [
        { label: '竖直跃迁：电子从价带顶到导带底 k 不变，ħω = E_g，满足准动量守恒的选择定则 k′ = k', correct: true, explain: '对。在能带图上初态和末态几乎在一条竖直线上，价带顶和导带底处于 k 空间同一点。' },
        { label: '非竖直跃迁，必须有声子参加', correct: false, explain: '那是间接带隙（Ge、Si）。' },
        { label: '电子要跑到布里渊区的另一个角上', correct: false, explain: 'k 不变。' },
        { label: '光子要带走全部动量', correct: false, explain: '光子的波矢很小，跃迁前后电子的 k 可以看作不变。' }
      ]
    },
    {
      qid: 'ind-why', concept: '直接与间接带隙',
      prompt: '间接带隙半导体（Ge、Si）的跃迁为什么需要声子参与？',
      go: { act: 'semi-indirect-si', label: '去关掉声子，看电子卡在哪' },
      options: [
        { label: '光子的波矢很小，只能提供能量；电子从价带顶到导带底所需的动量由声子提供，跃迁时伴随吸收或发出一个声子', correct: true, explain: '对。单纯吸收光子不能使电子由价带顶跃迁至导带底。' },
        { label: '因为声子提供主要的能量', correct: false, explain: '能量几乎全由光子提供，声子只出动量。' },
        { label: '因为光子的动量太大', correct: false, explain: '光子的动量小到可以忽略。' },
        { label: '因为声子把电子反射回价带', correct: false, explain: '声子是来补动量的。' }
      ]
    },
    {
      qid: 'ind-photon-k', concept: '直接与间接带隙',
      prompt: '为什么直接带隙的跃迁可以看作 k 不变？',
      go: { act: 'semi-indirect', label: '去读光子波矢和布里渊区大小的比' },
      options: [
        { label: '光子的波矢很小：1 eV 的光子约 0.005 nm⁻¹，还不到硅布里渊区边界的 0.1%', correct: true, explain: '对。k = E/ħc，对电子的 k 来说可以忽略，所以跃迁过程中电子的波矢可以看作是不变的。' },
        { label: '因为光子的能量为零', correct: false, explain: '光子带着能量 ħω。' },
        { label: '因为声子把光子抵消了', correct: false, explain: '直接带隙里根本不需要声子。' },
        { label: '因为布里渊区没有边界', correct: false, explain: '布里渊区当然有边界。' }
      ]
    },
    {
      qid: 'ind-momentum', concept: '直接与间接带隙',
      prompt: '非竖直跃迁中，准动量守恒的选择定则是什么？',
      go: { act: 'semi-indirect-si', label: '去看斜着走的那一段箭头' },
      options: [
        { label: 'ħk′ − ħk = ±ħq，声子的准动量和电子的准动量数量级相当', correct: true, explain: '对。所以声子能补上电子缺的那部分动量。' },
        { label: 'ħk′ = ħk，k 必须不变', correct: false, explain: '那是直接带隙的竖直跃迁。' },
        { label: 'ħk′ − ħk = ħω/c，动量全由光子出', correct: false, explain: '光子的动量太小，远不够。' },
        { label: '跃迁时动量必须变成零', correct: false, explain: '动量在电子、光子、声子之间转移。' }
      ]
    },
    {
      qid: 'ind-energy', concept: '直接与间接带隙',
      prompt: 'Si 是间接带隙材料，E_g = 1.12 eV。用一个能量 1.20 eV 的光子照射，但没有任何声子参与，电子能不能从价带顶跃迁到导带底？',
      go: { act: 'semi-indirect-si-nophonon', label: '去关掉声子，把光子能量调到 1.20 eV' },
      options: [
        { label: '不能：能量够了，但导带底和价带顶的 k 不同，缺的动量只能由声子提供', correct: true, explain: '对。能量守恒之外还要满足准动量守恒。' },
        { label: '能，因为 1.20 > 1.12', correct: false, explain: '能量守恒只是必要条件之一。' },
        { label: '能，只要光再强一点', correct: false, explain: '强度改变不了单个光子的动量。' },
        { label: '不能，因为 1.20 eV 太大', correct: false, explain: '问题不在能量，而在动量。' }
      ]
    },
    {
      qid: 'emit-reverse', concept: '复合发光',
      prompt: '电子–空穴对复合发光是什么过程的逆过程？',
      go: { act: 'semi-emit', label: '去看电子掉回空穴，飞出一个光子' },
      options: [
        { label: '本征光吸收的逆过程：导带底的电子跃迁到价带顶的空能级，发出能量约等于带隙宽度的光子', correct: true, explain: '对。所以发光波长也可以用带隙算出来。' },
        { label: '光电效应的逆过程', correct: false, explain: '是本征光吸收的逆过程。' },
        { label: '声子散射的逆过程', correct: false, explain: '和声子散射无关。' },
        { label: '热传导的逆过程', correct: false, explain: '那是第三章的热学过程。' }
      ]
    },
    {
      qid: 'emit-wavelength', concept: '复合发光', type: 'numeric',
      prompt: '一种直接带隙材料的带隙是 1.90 eV。导带底的电子和价带顶的空穴复合，发出的光波长约是多少 nm？（hc = 1240 eV·nm）',
      answer: 652.5, tol: 8, unit: 'nm',
      go: { act: 'semi-emit', label: '去把带隙调到 1.90 eV，看 LED 的颜色' },
      explain: '对。λ = 1240 / 1.90 ≈ 653 nm，红光。',
      retry: '光子能量约等于带隙：λ = hc/E_g。'
    },
    {
      qid: 'emit-led', concept: '复合发光', type: 'numeric',
      prompt: '红外 LED 常用 GaAs，带隙 1.42 eV。它发出的光波长约是多少 nm？（hc = 1240 eV·nm）',
      answer: 873, tol: 10, unit: 'nm',
      go: { act: 'semi-emit-ir', label: '去点 GaAs 红外那个按钮' },
      explain: '对。1240 / 1.42 ≈ 873 nm，在人眼看不见的红外。',
      retry: 'λ = 1240 / 1.42。'
    },
    {
      qid: 'emit-indirect', concept: '复合发光',
      prompt: '为什么间接带隙材料（比如硅）的发光效率低？',
      go: { act: 'semi-emit-indirect', label: '去把直接带隙关掉，看多出来的声子' },
      options: [
        { label: '导带底和价带顶的 k 不同，电子–空穴复合也要声子参与，几率小得多', correct: true, explain: '对。所以 LED 一般用直接带隙材料；间接带隙的 GaP 要靠掺氮才能有效地发绿光。' },
        { label: '因为硅的带隙太宽', correct: false, explain: '硅的带隙 1.12 eV 并不算宽。' },
        { label: '因为硅里没有电子', correct: false, explain: '有问题的是动量守恒，不是没有电子。' },
        { label: '因为硅不吸收光', correct: false, explain: '恰恰相反，它对可见光吸收很强。' }
      ]
    },
    {
      qid: 'emit-color', concept: '复合发光', type: 'numeric',
      prompt: '蓝光 LED 用 InGaN，带隙约 2.76 eV。发出的光波长约是多少 nm？（hc = 1240 eV·nm）',
      answer: 449, tol: 8, unit: 'nm',
      go: { act: 'semi-emit-blue', label: '去点 InGaN 蓝光那个按钮' },
      explain: '对。1240 / 2.76 ≈ 449 nm，蓝光。带隙越宽，发光波长越短。',
      retry: 'λ = 1240 / 2.76。'
    },
    {
      qid: 'mass-def', concept: '有效质量',
      prompt: '带边有效质量的表达式是什么？',
      go: { act: 'semi-mass', label: '去看 E(k) 的曲率和读数' },
      options: [
        { label: 'm* = ħ²/(d²E/dk²)', correct: true, explain: '对。它是半导体的基本参量之一：导带底附近电子的有效质量和价带顶附近空穴的有效质量。' },
        { label: 'm* = ħ²/(dE/dk)', correct: false, explain: '一阶导数是速度（群速度），曲率要二阶导数。' },
        { label: 'm* = d²E/dk²', correct: false, explain: '还差 ħ²，而且要取倒数。' },
        { label: 'm* = E/k²', correct: false, explain: '有效质量由曲率决定，不是由能量本身决定。' }
      ]
    },
    {
      qid: 'mass-meaning', concept: '有效质量',
      prompt: '带底处能带弯曲得越厉害（曲率越大），有效质量怎样？',
      go: { act: 'semi-mass', label: '去在带底附近挪一挪 k' },
      options: [
        { label: '越小：有效质量衡量的是外场把电子加速的难易，曲率大则容易被加速', correct: true, explain: '对。GaAs 的带底很「尖」，电子的有效质量只有 0.067 m₀。' },
        { label: '越大', correct: false, explain: 'm* 和曲率成反比。' },
        { label: '和曲率无关', correct: false, explain: 'm* = ħ²/(d²E/dk²)，正是由曲率决定的。' },
        { label: '永远是负的', correct: false, explain: '带底为正，带顶才是负的。' }
      ]
    },
    {
      qid: 'mass-top', concept: '有效质量',
      prompt: '紧束缚带 E = −2t·cos(ka)。在拐点 ka = π/2 处，有效质量是多少？',
      go: { act: 'semi-mass-inflection', label: '去把 k 拖到 0.5，看读数怎么变' },
      options: [
        { label: '发散：d²E/dk² = 0；过了拐点曲率变号，有效质量变为负', correct: true, explain: '对。带顶附近 m* = −ħ²/(2t)，为负：这里的空穴就像一个带正电的粒子。' },
        { label: '等于 m₀', correct: false, explain: '和自由电子质量没有关系。' },
        { label: '等于 ħ²/2t', correct: false, explain: '那是带底 k = 0 处的值。' },
        { label: '等于零', correct: false, explain: '曲率为零时有效质量是发散，不是零。' }
      ]
    },
    {
      qid: 'mass-number', concept: '有效质量', type: 'numeric',
      prompt: '取 ħ = a = t = 1，紧束缚带 E = −2t·cos(ka) 的有效质量 m* = 1/(2t·cos ka)。k = π/3 时 m* 是多少？',
      answer: 1, tol: 0.02, unit: '',
      go: { act: 'semi-mass', label: '去把 k 拖到 π/3 读一读' },
      explain: '对。cos(π/3) = 0.5，m* = 1/(2 × 0.5) = 1；带底 k = 0 时是 0.5。',
      retry: 'm* = ħ²/(d²E/dk²)，这里 d²E/dk² = 2t·cos ka。'
    },
    {
      qid: 'mass-gaas', concept: '有效质量',
      prompt: '电子的导电有效质量：Si 0.26 m₀、Ge 0.12 m₀、GaAs 0.067 m₀。同样的外力下，谁家的电子加速度最大？',
      go: { act: 'semi-mass-gaas', label: '去选砷化镓，点「同样的力推一下」' },
      options: [
        { label: 'GaAs：有效质量最小，a = F/m* 最大', correct: true, explain: '对。所以 GaAs 的电子迁移率约 8500 cm²/(V·s)，比硅的 1450 大好几倍。' },
        { label: 'Si：它的带隙最大', correct: false, explain: '加速度由有效质量决定，和带隙大小无关。' },
        { label: 'Ge：它的空穴最多', correct: false, explain: '这里比的是电子的有效质量。' },
        { label: '三者一样', correct: false, explain: '有效质量差好几倍。' }
      ]
    },
    {
      qid: 'dope-donor', concept: '施主与受主',
      prompt: '施主杂质是什么？',
      go: { act: 'semi-dope', label: '去把磷掺进硅，看多余的电子' },
      options: [
        { label: '在带隙中提供带有电子的能级，能级略低于导带底，电子很容易被热激发到导带', correct: true, explain: '对。比如把 P 掺进 Si：P 有五个价电子，成键后多出一个。' },
        { label: '在带隙中提供一个空的能级', correct: false, explain: '那是受主。' },
        { label: '让禁带变宽的杂质', correct: false, explain: '杂质能级落在带隙里面。' },
        { label: '把导带填满的杂质', correct: false, explain: '它只提供很少量的电子。' }
      ]
    },
    {
      qid: 'dope-n', concept: '施主与受主',
      prompt: '主要依靠施主热激发到导带的电子导电，形成什么半导体？',
      go: { act: 'semi-dope', label: '去看掺磷的硅：N 型' },
      options: [
        { label: 'N 型半导体', correct: true, explain: '对。主要由施主杂质做成的半导体，靠施主热激发到导带的电子导电，叫 N 型半导体。' },
        { label: 'P 型半导体', correct: false, explain: 'P 型靠受主留下的空穴导电。' },
        { label: '本征半导体', correct: false, explain: '本征是纯净的、不掺杂质。' },
        { label: '绝缘体', correct: false, explain: '掺了施主杂质后导电性大大增强。' }
      ]
    },
    {
      qid: 'dope-acceptor', concept: '施主与受主',
      prompt: '受主杂质是什么？主要含受主杂质的半导体靠什么导电？',
      go: { act: 'semi-dope-boron', label: '去换成硼，看空穴' },
      options: [
        { label: '在带隙中提供空的能级；价带的一些电子被激发到受主能级，价带中留下许多空穴，主要靠空穴导电，形成 P 型半导体', correct: true, explain: '对。电子由价带激发到受主能级，比激发到导带容易得多。' },
        { label: '提供多余的电子，形成 N 型', correct: false, explain: '那是施主。' },
        { label: '让晶体变成绝缘体', correct: false, explain: '受主杂质对导电性影响很大。' },
        { label: '既不提供电子也不提供空穴', correct: false, explain: '受主能级接收电子后留下空穴。' }
      ]
    },
    {
      qid: 'dope-why', concept: '施主与受主',
      prompt: '为什么「一般温度下」就能把杂质束缚的电子激发到导带？',
      go: { act: 'semi-dope', label: '去对比两条箭头：到导带底和跨过整个带隙' },
      options: [
        { label: '杂质能级离导带底只有几十 meV，和室温的 k_BT ≈ 26 meV 同一量级；而越过整个带隙要 1 eV 量级', correct: true, explain: '对。P 在 Si 里的电离能是 0.045 eV，室温下几乎全部电离。' },
        { label: '因为杂质能级比导带还高', correct: false, explain: '施主能级略低于导带底。' },
        { label: '因为室温有几千度', correct: false, explain: '室温 300 K 对应 k_BT ≈ 0.026 eV。' },
        { label: '因为电子不需要能量就能跳', correct: false, explain: '仍需热能量，只是需要的很少。' }
      ]
    },
    {
      qid: 'dope-hydrogen', concept: '施主与受主', type: 'numeric',
      prompt: '把施主看成介电介质里的氢原子：E_d = 13.6 eV × m*/εr²。Si 的 εr = 11.7，取电子的导电有效质量 0.26 m₀，估出的电离能是多少 eV？（保留三位小数）',
      answer: 0.0258, tol: 0.003, unit: 'eV',
      go: { act: 'semi-dope', label: '去读「类氢估计」和实测值的对比' },
      explain: '对，约 0.026 eV；实测 P 在 Si 中是 0.045 eV，同一数量级。换用态密度有效质量 1.08 m₀ 会估成 0.107 eV——类氢模型只能估到数量级。',
      retry: '13.6 × 0.26 ÷ 11.7²。'
    },
    {
      qid: 'dope-ionization', concept: '施主与受主',
      prompt: '温度降到很低时，施主杂质会怎样？',
      go: { act: 'semi-dope-cold', label: '去把温度拉到 60 K，看电离比例' },
      options: [
        { label: '载流子冻结：杂质上的电子得不到足够的热能量，电离比例很小', correct: true, explain: '对。所以掺杂半导体在很低的温度下导电性也会掉下来。' },
        { label: '电离得更多，导电性更强', correct: false, explain: '温度越低热激发越弱。' },
        { label: '杂质会从晶体里跑出去', correct: false, explain: '杂质原子还在，只是电子没被激发。' },
        { label: '没有任何变化', correct: false, explain: '电离比例强烈依赖温度。' }
      ]
    },
    // 占位：有效质量的推导在半导体页内进行，答题记录挂在这个 qid 上
    { qid: 'semi-derive-mass', concept: '有效质量推导', type: 'inmodule', prompt: '推导闯关：有效质量' }
  ],
  cell: [
    {
      qid: 'cell-count', concept: '原胞与晶胞',
      prompt: '体心立方 BCC：惯用晶胞（那个立方体）里有几个格点？原胞里呢？',
      go: { act: 'cell-surgery', label: '去原胞手术台数一数' },
      options: [
        { label: '晶胞 2 个，原胞 1 个', correct: true, explain: '正确。立方体里 8 个角点各算 ⅛、再加 1 个完整的体心 = 2；原胞的定义就是只含 1 个格点，体积是晶胞的一半（a³/2）。' },
        { label: '晶胞 1 个，原胞 1 个', correct: false, explain: '漏了体心：立方体中心还完整地含着 1 个格点，所以是 8×⅛ + 1 = 2。' },
        { label: '晶胞 2 个，原胞 2 个', correct: false, explain: '原胞只含 1 个格点。BCC 的原胞体积是 a³/2，正好是晶胞的一半。' }
      ]
    },
    {
      qid: 'cell-volume', concept: '原胞与晶胞', type: 'numeric',
      prompt: '面心立方 FCC 的常规晶胞体积是 a³。它的原胞体积是 a³ 的几倍？（填数字，可以填分数，如 1/4）',
      answer: 0.25, tol: 1e-6, unit: '× a³',
      go: { act: 'cell-fcc', label: '去手术台看 FCC 的原胞' },
      explain: '对。FCC 晶胞里有 4 个格点，原胞只能有 1 个，所以原胞体积是 a³/4。手术台里给 FCC 选 (0, ½, ½)、(½, 0, ½)、(½, ½, 0) 三根基矢，体积读数正是 0.25 a³。',
      retry: '先数数 FCC 晶胞里有几个格点：原胞只含 1 个。'
    },
    {
      qid: 'cell-basis-unique', concept: '基矢与格矢',
      prompt: 'BCC 的标准原胞基矢是 (−½, ½, ½)、(½, −½, ½)、(½, ½, −½)。如果改用 (1, 0, 0)、(0, 1, 0)、(½, ½, ½) 围一个平行六面体，它？',
      go: { act: 'cell-alt', label: '去手术台试试这组基矢' },
      options: [
        { label: '也是原胞：体积 a³/2，恰好 1 个格点——基矢的选择不唯一', correct: true, explain: '正确。只要三根矢量都是格矢，围出的体积又等于原胞体积（a³/2），它就是一个合法的原胞。基矢有无穷多种选法。' },
        { label: '不是原胞：和书上那组长得不一样', correct: false, explain: '判断标准是「都是格矢 + 恰含 1 个格点」，不是长得像不像标准答案。算算体积：1 × 1 × ½ = a³/2。' },
        { label: '不是原胞：体积是标准原胞的两倍', correct: false, explain: '这组的体积是 ½ a³，和标准原胞一样大，不是两倍。' }
      ]
    },
    {
      qid: 'cell-ws', concept: '维格纳–赛茨原胞',
      prompt: '维格纳–赛茨原胞是怎么画出来的？',
      go: { act: 'cell-ws', label: '去一格一格把它切出来' },
      options: [
        { label: '以一个格点为中心，作它到近邻格点连线的中垂面，这些面围出的区域', correct: true, explain: '正确。因为是用中垂面切出来的，它既是最小重复单元（只含 1 个格点），又同时反映了晶体的周期性和格点的对称性。' },
        { label: '就是晶体学里那个惯用晶胞', correct: false, explain: '惯用晶胞（如 BCC 的立方体）含 2 个格点，不是最小单元；WS 原胞才是。' },
        { label: '把惯用晶胞沿体对角线切开得到', correct: false, explain: '和体对角线无关——WS 原胞由「到近邻连线的中垂面」决定，形状随格子不同而不同。' }
      ]
    },
    {
      qid: 'cell-ws-shape', concept: '维格纳–赛茨原胞',
      prompt: 'FCC 格子的 WS 原胞是什么形状？',
      go: { act: 'cell-ws-fcc', label: '去切 FCC 的 WS 原胞' },
      options: [
        { label: '菱形十二面体（12 个面、14 个顶点）', correct: true, explain: '正确。FCC 的 12 个最近邻的中垂面一上来就把它围拢，得到菱形十二面体。它也是 BCC 晶体的第一布里渊区（BCC 的倒格子是 FCC）。' },
        { label: '截角八面体（14 个面）', correct: false, explain: '截角八面体是 BCC 格子的 WS 原胞：只请 8 个最近邻时是个八面体，再请 6 个沿立方边的邻居把角削掉，才围拢。' },
        { label: '立方体', correct: false, explain: '立方体是简单立方 SC 的 WS 原胞。' }
      ]
    },
    {
      qid: 'cell-ws-euler', concept: '维格纳–赛茨原胞', type: 'numeric',
      prompt: '菱形十二面体有 14 个顶点、24 条棱。凸多面体满足「顶点数 − 棱数 + 面数 = 2」，它有几个面？',
      answer: 12, tol: 0,
      go: { act: 'cell-ws', label: '去数一数' },
      explain: '对。14 − 24 + F = 2，所以 F = 12。WS 页每切一刀都实时显示顶点、棱、面三个数，三者始终满足这个关系。',
      retry: '把 14 − 24 + F = 2 解一下。'
    }
  ],
  miller: [
    {
      qid: 'miller-recipe', concept: '密勒指数',
      prompt: '一晶面在三根轴上的截距为 2a、2a、∞（与第三根轴平行），它的密勒指数是？',
      go: { act: 'miller-plane', label: '去晶面页把截距调到 2、2、∞' },
      options: [
        { label: '(110)', correct: true, explain: '正确。截距取倒数 → ½、½、0，乘 2 通分成整数 → 1、1、0。∞ 取倒数为 0，表示晶面与该轴平行。' },
        { label: '(220)', correct: false, explain: '截距是 2：倒数是 ½、½、0，乘 2 通分得 (110)。(220) 对应截距 ½、½、∞ 的面——和 (110) 平行，但面间距只有一半。' },
        { label: '(½ ½ 0)', correct: false, explain: '密勒指数必须是整数——取完倒数还要通分。' },
        { label: '(11)', correct: false, explain: '密勒指数固定写三位：与轴平行的那一位写 0，不能省略。' },
        { label: '(111)', correct: false, explain: '∞ 取倒数是 0，不是 1。与轴平行时该指数为 0。' }
      ]
    },
    {
      qid: 'miller-no-reduce', concept: '密勒指数',
      prompt: '晶面 (220) 与晶面 (110) 是什么关系？',
      go: { act: 'miller-plane-220', label: '去晶面页把截距调到 ½、½、∞' },
      options: [
        { label: '互相平行，但 (220) 的面间距只有 (110) 的一半——是另一族晶面', correct: true, explain: '正确。密勒指数只通分、不约分：截距 ½、½、∞ 的面取倒数就是 (220)。约分会指向另一族面。对比一下：方向指数才约分，[222] 和 [111] 是同一个方向。' },
        { label: '同一族晶面，只是写法不同', correct: false, explain: '如果约分，面间距就变了：(220) 的 d = a/(2√2)，只有 (110) 的一半。它们平行，但不是同一族。' },
        { label: '互相垂直', correct: false, explain: '指数成比例的两个面互相平行（法线同向），不会垂直。' }
      ]
    },
    {
      qid: 'miller-sum', concept: '密勒指数', type: 'numeric',
      prompt: '晶面在三根轴上的截距为 −2a、−2a、2a，密勒指数记作 (h k l)。h + k + l = ？',
      answer: -1, tol: 1e-9,
      go: { act: 'miller-plane-neg', label: '去晶面页看这道例题' },
      explain: '对。(−1 −1 1)，写成 (1̄ 1̄ 1)：−1 + (−1) + 1 = −1。负号表示晶面在这根轴上的截距朝负方向。',
      retry: '取倒数得 −½、−½、½，通分乘 2 得到三个整数再相加。'
    },
    {
      qid: 'miller-dir', concept: '晶向指数',
      prompt: '从原点 O 经过格点 (1, 1, 1) 一直到 (2, 2, 2)，这条晶列的方向指数是？',
      go: { act: 'miller-dir', label: '去晶向页点两个格点' },
      options: [
        { label: '[111]（约成最小整数）', correct: true, explain: '正确。晶向指数只表示方向：位移 2、2、2 约成 1、1、1。[222] 与 [111] 是同一个方向。' },
        { label: '[222]', correct: false, explain: '要约成最小整数——方向不涉及长短。[222] 和 [111] 是同一个晶向。' },
        { label: '[111] 与 [222] 方向相反', correct: false, explain: '相反方向要把三个指数全部变号，写成 [1̄ 1̄ 1̄]。' }
      ]
    },
    {
      qid: 'miller-family-dir', concept: '晶向指数', type: 'numeric',
      prompt: '立方晶格中，与 [110] 等价的晶向（⟨110⟩ 族）一共有几个？',
      answer: 12, tol: 0,
      go: { act: 'miller-family-110', label: '去等效族页把 ⟨110⟩ 的 12 个方向画出来' },
      explain: '对。12 个：立方体有 6 条面对角线，每条有正反两个方向，6 × 2 = 12。同理 ⟨100⟩ 有 6 个，⟨111⟩ 有 8 个。',
      retry: '想一想：立方体有几条面对角线？每条有正反两个方向。'
    },
    {
      qid: 'miller-family-plane', concept: '等效晶面族',
      prompt: '立方晶格的 {111} 晶面族：有几个取向？这些面围成的闭合多面体有几张面？',
      go: { act: 'miller-family', label: '去等效族页看 {111}' },
      options: [
        { label: '4 个取向，8 张面', correct: true, explain: '正确。平行面算同一取向：(111)、(1̄11)、(11̄1)、(111̄) 共 4 个取向；加上对面的那一半，8 张面围成一个正八面体。笔记里写「{111} 4 个等效面」，用的就是取向数。' },
        { label: '8 个取向，8 张面', correct: false, explain: '(111) 和 (1̄ 1̄ 1̄) 是两张平行的面，属于同一取向。取向数是 4，面数才是 8。' },
        { label: '4 个取向，4 张面', correct: false, explain: '每个取向都有两张面对面的平行面，所以闭合多面体有 8 张面（八面体）。' },
        { label: '6 个取向，12 张面', correct: false, explain: '那是 {110}：6 个取向、12 张面，围成菱形十二面体。' }
      ]
    },
    {
      qid: 'miller-normal', concept: '密勒指数',
      prompt: '立方晶体中，晶面 (hkl) 的法线方向可以用什么指数表示？',
      go: { act: 'miller-plane', label: '去晶面页打开「显示法线」' },
      options: [
        { label: '[hkl]——与面指数完全相同', correct: true, explain: '正确。这是立方晶系独有的便利：面指数就是法线的晶向指数。所以 (111) 面的法线沿 [111]，即体对角线方向。' },
        { label: '[khl]（换一个顺序）', correct: false, explain: '不是打乱顺序——立方晶系里法线指数与面指数逐个相同。' },
        { label: '无法由面指数确定', correct: false, explain: '立方晶系里可以直接读出来：法线指数 = 面指数。其他晶系没有这么简单。' }
      ]
    },
    {
      qid: 'miller-dspacing', concept: '面间距与面密度', type: 'numeric',
      prompt: '立方晶格常数 a = 4.00 Å。晶面间距 d = a / √(h² + k² + l²)，那么 (220) 面间距是多少？（单位 Å，保留两位小数）',
      answer: 1.4142, tol: 0.01, unit: 'Å',
      go: { act: 'miller-plane-220', label: '去晶面页看 (220) 的面间距' },
      explain: '对。h² + k² + l² = 4 + 4 = 8，√8 = 2.83，d = 4.00 / 2.83 ≈ 1.41 Å。指数越高，面间距越小。',
      retry: '先算 h² + k² + l² = 2² + 2² + 0²。'
    },
    {
      qid: 'miller-densest', concept: '面间距与面密度',
      prompt: '面心立方 FCC 中，原子面密度最大的晶面族是？',
      go: { act: 'miller-density', label: '去面密度模式数一数，换晶体对比' },
      options: [
        { label: '(111)', correct: true, explain: '正确。(100)、(110)、(111) 的面密度分别是 2/a²、√2/a²、4/(√3 a²) ≈ 2.31/a²——(111) 最大，它是 FCC 的密排面。' },
        { label: '(100)', correct: false, explain: '(100) 的面密度是 2/a²，小于 (111) 的 4/(√3 a²) ≈ 2.31/a²。' },
        { label: '(110)', correct: false, explain: '(110) 看起来穿过很多原子，但 FCC 里只有角点和一类面心落在这族面上，面密度 √2/a² ≈ 1.41/a²，三者里最小。' }
      ]
    },
    {
      qid: 'miller-pd-count', concept: '面间距与面密度', type: 'numeric',
      prompt: 'FCC 晶胞被 (111) 面切出一个正三角形：三个顶点各有一个角上的原子，三条边的中点各有一个面心原子。这块面上一共算几个原子？',
      answer: 2, tol: 0,
      go: { act: 'miller-density', label: '去面密度模式，看着图数一遍' },
      explain: '对。顶点上的原子被 6 块面共用，各算 ⅙；边中点上的被 2 块共用，各算 ½：3 × ⅙ + 3 × ½ = 2。再除以三角形的面积 (√3/2)a²，就是面密度 4/(√3 a²)。',
      retry: '被几块面共用，就只算几分之一：顶点上的 ⅙，边中点上的 ½。'
    },
    // 占位：看图报数在晶向与晶面页内进行，答题记录挂在这两个 qid 上，掌握度照常统计
    { qid: 'miller-read-plane', concept: '密勒指数', type: 'inmodule', prompt: '看图报数：晶面' },
    { qid: 'miller-read-dir', concept: '晶向指数', type: 'inmodule', prompt: '看图报数：晶向' }
  ],
  bond: [
    {
      qid: 'bond-eb', concept: '结合能', go: { act: 'bond-well', label: '去势能井看阱有多深' },
      prompt: '结合能 E_b = E_N − E_0。E_N 是 N 个原子互不相干时的总能量，E_0 是它们结合成晶体后的总能量。E_b 是正的，这说明？',
      options: [
        { label: 'E_0 < E_N：结合以后能量更低，E_b 就是把晶体拆散至少要给的能量', correct: true, explain: '正确。以自由原子的能量为基准，结合后能量越低晶体越稳定，E_b 越大。势能井越深，结合能越大。' },
        { label: 'E_0 > E_N：结合以后能量更高', correct: false, explain: '结合后能量更低晶体才稳定（E_0 < E_N）。要是能量更高，原子会自己散开。' },
        { label: 'E_b 是把晶体加热升高的温度', correct: false, explain: '结合能是两个能量之差，不是温度。' }
      ]
    },
    {
      qid: 'bond-units', concept: '结合能', type: 'numeric',
      prompt: '结合能有时用 eV/atom，有时用 kJ/mol。1 eV/atom 等于多少 kJ/mol？（一个电子的电荷乘 1 伏特，再乘阿伏伽德罗常数；保留两位小数）',
      answer: 96.485, tol: 0.02, unit: 'kJ/mol',
      go: { act: 'bond-units', label: '去换算器里核对' },
      explain: '对。1.602×10⁻¹⁹ C × 1 V × 6.022×10²³ /mol ≈ 96485 J/mol ≈ 96.49 kJ/mol。热化学卡取 1 卡 = 4.184 J，所以 1 eV/atom = 23.06 kcal/mol。',
      retry: 'e（1.602×10⁻¹⁹ C）× N_A（6.022×10²³ /mol）等于多少 J/mol？'
    },
    {
      qid: 'bond-eq', concept: '势能与作用力', go: { act: 'bond-well', label: '去势能井把原子放回 r₀' },
      prompt: '原子间作用力 f(r) = −du(r)/dr。在平衡间距 r₀ 处：',
      options: [
        { label: '势能取极小值，f = 0', correct: true, explain: '正确。势能曲线在 r₀ 最低，切线是平的，斜率为零所以受力为零：引力与斥力正好抵消。' },
        { label: '势能取极小值，引力最大', correct: false, explain: '引力最大是在 rₘ，比 r₀ 靠外一点；r₀ 处切线是平的，f = 0。' },
        { label: '势能取极大值，f = 0', correct: false, explain: 'r₀ 是势能的最低点，不是最高点。' }
      ]
    },
    {
      qid: 'bond-rm', concept: '势能与作用力', go: { act: 'bond-well-pull', label: '去加大外力，把它拉断' },
      prompt: 'rₘ 处引力最大。关于 rₘ，正确的是？',
      options: [
        { label: 'f 在 rₘ 取极小值：df/dr = 0，也就是 d²u/dr² = 0，势能曲线在这里是拐点', correct: true, explain: '正确。过了 rₘ 再往外拉，引力反而越来越小。外力一旦超过 |f(rₘ)|，原子就再也找不到平衡位置，被拉断——这个力就是抗张强度。' },
        { label: 'rₘ 处势能最低', correct: false, explain: '势能最低的是 r₀。rₘ 在 r₀ 外侧，是势能曲线的拐点。' },
        { label: 'rₘ 处引力为零', correct: false, explain: '引力为零的是 r₀（和无穷远）；rₘ 处引力最大。' }
      ]
    },
    {
      qid: 'bond-struct', concept: '离子晶体结构', go: { act: 'bond-lattice', label: '去把三种晶体拆开看' },
      prompt: 'NaCl 型、CsCl 型、ZnS 型离子晶体的配位数依次是？',
      options: [
        { label: '6、8、4', correct: true, explain: '正确。NaCl 型：正离子在 6 个异号离子的中心（八面体）；CsCl 型：在立方体的体心，8 个；ZnS 型（闪锌矿）：在四面体的中心，4 个。' },
        { label: '8、6、4', correct: false, explain: '配位数 8 的是 CsCl 型（体心），NaCl 型是 6。' },
        { label: '6、6、6', correct: false, explain: 'CsCl 型是 8，ZnS 型是 4。' }
      ]
    },
    {
      qid: 'bond-sublattice', concept: '离子晶体结构', go: { act: 'bond-lattice-cscl', label: '去拆 CsCl 看两套简单立方' },
      prompt: 'CsCl 结构可以看成：',
      options: [
        { label: '两套简单立方子格，Cs⁺ 位于 Cl⁻ 组成的立方体的体心', correct: true, explain: '正确。所以它的布拉维格子是简单立方——不是体心立方，体心和角点是不同的离子。' },
        { label: '两套面心立方子格沿 [100] 错开 a/2', correct: false, explain: '那是 NaCl 型的结构。' },
        { label: '体心立方格子，每个格点挂一个 CsCl', correct: false, explain: '体心立方格子的体心和角点必须是相同的原子。CsCl 里这两处是不同的离子，只能算简单立方格子加一个含两个离子的基元。' }
      ]
    },
    {
      qid: 'bond-madelung', concept: '马德隆常数', type: 'numeric',
      prompt: '取 NaCl 中的一个 Na⁺ 做参考：最近的是 6 个 Cl⁻（距离 r₀），其次是 12 个 Na⁺（距离 √2 r₀），再是 8 个 Cl⁻（距离 √3 r₀）。异号离子的贡献记正、同号记负，把这三层的 ±1/r 加起来，累加值是多少？（以 e²/4πε₀r₀ 为单位，保留三位小数）',
      answer: 2.1335, tol: 0.002, unit: '',
      go: { act: 'bond-madelung', label: '去一层层加到第三层' },
      explain: '对。6 − 12/√2 + 8/√3 = 6 − 8.485 + 4.619 = 2.134。真正的马德隆常数是 1.748，还要继续加很多层，部分和会围着它来回摆动。',
      retry: '第一层 +6/1，第二层 −12/√2，第三层 +8/√3。'
    },
    {
      qid: 'bond-madelung-why', concept: '马德隆常数', go: { act: 'bond-madelung', label: '去看三种加法的差别' },
      prompt: '马德隆常数为什么不能把所有离子的 ±q/r 一项项直接加出来？',
      options: [
        { label: '正负离子交替出现，一项正一项负，部分和围着真值大幅摆动，收敛极慢', correct: true, explain: '正确。按距离逐层加并不收敛（Emersleben，1951）；按立方块加能收敛，但要加很多块。实用的是 Evjen 中性块和 Ewald 求和。' },
        { label: '离子有无穷多个，所以根本没法算', correct: false, explain: '无穷多项不等于没法算：换一种加法（中性块、Ewald 求和），几步就能得到 1.747565。' },
        { label: '因为离子的电荷不是整数', correct: false, explain: '模型里就把离子当成点电荷 ±e，难点不在电荷是不是整数。' }
      ]
    },
    {
      qid: 'bond-cohesion', concept: '离子晶体结合能', type: 'numeric',
      prompt: 'NaCl：μ = 1.7476，z = 1，r₀ = 2.82 Å，n = 8。库仑项 μz²e²/(4πε₀r₀) = 861 kJ/mol。结合能 E_b = 库仑项 × (1 − 1/n)，等于多少 kJ/mol？（取整数）',
      answer: 753, tol: 2, unit: 'kJ/mol',
      go: { act: 'bond-energy', label: '去结合能模式拖一拖 n' },
      explain: '对。861 × 7/8 ≈ 753 kJ/mol。排斥项在平衡时正好占库仑项的 1/n。',
      retry: 'n = 8，所以 (1 − 1/n) = 7/8。'
    },
    {
      qid: 'bond-covalent', concept: '共价结合', type: 'numeric',
      prompt: '金刚石结构里每个碳原子有 4 个最近邻。任意两根键之间的夹角是多少度？（保留一位小数）',
      answer: 109.47, tol: 0.06, unit: '°',
      go: { act: 'bond-covalent', label: '去把键角标出来' },
      explain: '对。四个邻居在一个正四面体的顶点上，键角是 arccos(−1/3) = 109.47°。共价键有饱和性和方向性，所以配位数只有 4。',
      retry: '四个邻居两两等距，构成一个正四面体。'
    },
    {
      qid: 'bond-metal', concept: '金属结合', go: { act: 'bond-covalent-metal', label: '去数一数最近邻' },
      prompt: '金属晶体为什么多是密堆积（面心立方、六角密堆积，配位数 12）？',
      options: [
        { label: '价电子被所有原子共有，金属键没有方向性和饱和性，原子挤得越满能量越低', correct: true, explain: '正确。金属键不挑方向，能塞多近就塞多近；体心立方稍松一些，配位数 8。' },
        { label: '因为金属离子都带正电，互相排斥', correct: false, explain: '离子间的排斥正是靠共有化电子的吸引来抵消的；密堆积是吸引没有方向性的结果。' },
        { label: '因为金属键和共价键一样有固定的方向', correct: false, explain: '有固定方向的是共价键，金刚石因此配位数只有 4。' }
      ]
    },
    {
      qid: 'bond-vdw', concept: '范德瓦耳斯结合', go: { act: 'bond-well-vdw', label: '去看很浅的范德瓦耳斯势能井' },
      prompt: '范德瓦耳斯力的本质是？',
      options: [
        { label: '原子或分子的瞬时电偶极矩之间的感应作用', correct: true, explain: '正确。这种力很弱，所以靠它结合的晶体（如惰性气体晶体）结合力弱、熔点低、硬度小。' },
        { label: '电子在原子之间共有', correct: false, explain: '那是金属性结合。' },
        { label: '正负离子之间的静电引力', correct: false, explain: '那是离子性结合。' }
      ]
    },
    {
      qid: 'bond-en', concept: '负电性', type: 'numeric',
      prompt: 'Na 的第一电离能 I = 5.14 eV，电子亲和能 A = 0.55 eV。按 x = 0.18 (I + A) 计算 Na 的负电性（保留两位小数）。',
      answer: 1.02, tol: 0.01, unit: '',
      go: { act: 'bond-en', label: '去周期表上点 Na 核对' },
      explain: '对。0.18 × (5.14 + 0.55) = 1.02。',
      retry: '先把 I 和 A 相加，再乘 0.18。'
    },
    {
      qid: 'bond-en-trend', concept: '负电性', go: { act: 'bond-en', label: '去周期表上看趋势和例外' },
      prompt: '主族元素的电离能和负电性在周期表里怎样变化？',
      options: [
        { label: '同一周期从左到右总体增大，同一族从上到下总体减小（个别地方有例外）', correct: true, explain: '正确。表上有几处小例外，比如 Be → B、Mg → Al 略降。' },
        { label: '同一周期从左到右减小，同一族从上到下增大', correct: false, explain: '方向反了：越靠右上（氟）越想抢电子，越靠左下（铯）越容易丢电子。' },
        { label: '没有规律，每种元素都不一样', correct: false, explain: '趋势很明显：右上角的氟最大，左下角的铯最小。' }
      ]
    },
    // 占位：负电性「比一比」在固体的结合页内进行，答题记录挂在这个 qid 上，掌握度照常统计
    { qid: 'bond-en-pick', concept: '负电性', type: 'inmodule', prompt: '比一比：谁的负电性大' }
  ],
  symmetry: [
    {
      qid: 'sym-count', concept: '对称操作', type: 'numeric',
      prompt: '立方体绕三根立方轴（x、y、z 轴）各转 90°、180°、270°，一共得到几个转动对称操作？',
      answer: 9, tol: 0,
      go: { act: 'systems-sym-100', label: '去绕 x 轴把三个角度各转一次' },
      explain: '对。3 条轴 × 3 个角度 = 9 个。',
      retry: '每条轴有 3 个非零的转角。'
    },
    {
      qid: 'sym-fdiag', concept: '对称操作', go: { act: 'systems-sym-110', label: '去试面对角线 [110]' },
      prompt: '绕立方体的面对角线转多少度，它能和原来重合？',
      options: [
        { label: '180°', correct: true, explain: '正确。6 条面对角线各给 1 个，共 6 个。' },
        { label: '120°', correct: false, explain: '120° 是绕体对角线的转角。' },
        { label: '90°', correct: false, explain: '90° 是绕立方轴（x、y、z 轴）的转角。' }
      ]
    },
    {
      qid: 'sym-axis', concept: '对称操作', go: { act: 'systems-sym-111', label: '去试体对角线 [111]' },
      prompt: '立方体绕体对角线转动，能和自身重合的转角是？',
      options: [
        { label: '120° 和 240°', correct: true, explain: '正确。4 条体对角线各 2 个转角，共 8 个。' },
        { label: '90° 和 270°', correct: false, explain: '那是绕立方轴的转角。' },
        { label: '只有 180°', correct: false, explain: '180° 是绕面对角线的转角。' }
      ]
    },
    {
      qid: 'sym-total', concept: '对称操作', type: 'numeric',
      prompt: '立方体一共有多少个转动对称操作？（立方轴 9 个 + 面对角线 6 个 + 体对角线 8 个 + 不动 1 个）',
      answer: 24, tol: 0,
      go: { act: 'systems-sym', label: '去把它们一个个收集齐' },
      explain: '对。9 + 6 + 8 + 1 = 24，正是笔记第 10 页的数法。',
      retry: '把四类相加。'
    },
    {
      qid: 'sym-inversion', concept: '对称操作', type: 'numeric',
      prompt: '在 24 个转动对称操作之上再加中心反演（每个点穿过中心落到对面），立方体的对称操作总数变成多少？',
      answer: 48, tol: 0,
      go: { act: 'systems-sym-inv', label: '去勾上中心反演再收集 24 个' },
      explain: '对。转动之后再做中心反演，立方体仍然和自身重合，于是对称操作翻倍到 48 个。',
      retry: '每个转动操作配一个「转动 + 反演」。'
    }
  ]
};

// ---------- 本机存储：latest-wins 的每题结果 + 追加式答题日志 ----------

function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { latest: {}, log: [] }; }
  catch { return { latest: {}, log: [] }; }
}
// ---------- 云同步：序列化 / 合并（学习码方案，见 cloudsync.js） ----------
export function serializeProgress() {
  const s = load();
  return JSON.stringify({ latest: s.latest, log: s.log });
}
// 合并云端进度到本地：latest 逐题取 at 较新者；log 按 at+qid 去重合并；tasks 按或合并
export function mergeRemoteProgress(remoteTasks) {
  const s = load();
  let remote = {};
  try { remote = JSON.parse(remoteTasks); } catch { remote = {}; }
  const remoteQuiz = remote.quiz ? JSON.parse(remote.quiz) : { latest: {}, log: [] };
  for (const [qid, rec] of Object.entries(remoteQuiz.latest || {})) {
    const cur = s.latest[qid];
    if (!cur || String(rec.at || '') > String(cur.at)) s.latest[qid] = rec;
  }
  const seenLog = new Set(s.log.map((x) => `${x.at}|${x.qid}`));
  for (const item of remoteQuiz.log || []) {
    const k = `${item.at}|${item.qid}`;
    if (!seenLog.has(k)) { seenLog.add(k); s.log.push(item); }
  }
  s.log.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (s.log.length > 300) s.log.length = 300;
  localStorage.setItem(STORE_KEY, JSON.stringify(s));
  // 任务清单：按或合并
  const tasks = Object.assign({}, remote.tasks || {});
  const cur = JSON.parse(localStorage.getItem('physics-space-tasks') || '{}');
  const mergedTasks = {}; for (const k of new Set([...Object.keys(cur), ...Object.keys(tasks)])) mergedTasks[k] = !!(cur[k] || tasks[k]);
  localStorage.setItem('physics-space-tasks', JSON.stringify(mergedTasks));
  // 笔记对照的「已动手」状态：交给 notes-map 按或合并
  if (remote.notes) window.dispatchEvent(new CustomEvent('notes-remote', { detail: remote.notes }));
  // 学伴对话：只有本机开启了「对话云同步」才会被 ai.js 接收
  if (remote.chat) window.dispatchEvent(new CustomEvent('ai-chat-remote', { detail: remote.chat }));
  return { latest: s.latest, log: s.log };
}
// 每日挑战选题：真正随学习进度自适应——
// ① 最近答错的优先；② 没做过的里，优先"最近 3 天学过的模块"；③ 全掌握则按最久未学的模块复习
const MODULE_NAMES = {
  lattice: '晶格与倒格子',
  exponential: '指数与复指数',
  phonon: '声子与色散',
  formula: '公式实验台',
  band: '能带入门',
  ft: '倒格子与傅里叶',
  diff: '衍射与布拉格',
  cell: '原胞手术台',
  miller: '晶向与晶面',
  bond: '固体的结合',
  latt: '晶格振动',
  thermal: '声子与热学性质',
  bloch: '能带理论',
  semi: '半导体',
  symmetry: '立方体对称操作'
};
export function pickDailyQuestion() {
  const s = load();
  const all = Object.entries(QUESTIONS).flatMap(([group, qs]) => qs.filter((q) => q.options).map((q) => ({ q, group }))); // 首页今日挑战按选项渲染，只抽选择题
  const mastery = (q) => {
    const l = s.latest[q.qid];
    return l ? (l.correct ? 1 : 0) : -1;
  };
  // 模块最近活跃时间
  const groupLast = {};
  for (const [group, qs] of Object.entries(QUESTIONS)) {
    let t = 0;
    for (const q of qs) { const l = s.latest[q.qid]; if (l) t = Math.max(t, Date.parse(l.at) || 0); }
    groupLast[group] = t;
  }
  const now = Date.now();
  const recentDays = 3;
  const isRecent = (group) => now - (groupLast[group] || 0) < recentDays * 86400000;
  const wrong = all.filter((x) => mastery(x.q) === 0);
  const untried = all.filter((x) => mastery(x.q) < 0);
  const mastered = all.filter((x) => mastery(x.q) >= 1);
  const day = Math.floor(now / 86400000);
  const hash = (str) => { let x = 0; for (const ch of String(str)) x = (x * 31 + ch.charCodeAt(0)) | 0; return Math.abs(x); };
  const rotate = (arr) => arr.slice().sort((a, b) => (hash(a.q.qid + day) % 997) - (hash(b.q.qid + day) % 997));
  let pool, hint;
  if (wrong.length) {
    pool = rotate(wrong).sort((a, b) => Date.parse(s.latest[b.q.qid].at || 0) - Date.parse(s.latest[a.q.qid].at || 0));
    hint = '优先复习你最近答错的题';
  } else if (untried.length) {
    const fromRecent = rotate(untried.filter((x) => isRecent(x.group)));
    pool = fromRecent.length ? fromRecent : rotate(untried);
    hint = fromRecent.length ? '来自你最近学习的模块的新概念' : '还没有做过的新概念题';
  } else {
    // 全掌握：按模块最久未复习的优先
    pool = mastered.slice().sort((a, b) => (groupLast[a.q.group] || 0) - (groupLast[b.q.group] || 0) || (hash(a.q.qid + day) % 997) - (hash(b.q.qid + day) % 997));
    hint = '全站概念已掌握——按最久未复习排序';
  }
  return { ...pool[0], allMastered: wrong.length === 0 && untried.length === 0, sourceHint: hint };
}
function save(state) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* 隐私模式等场景下静默 */ }
}
export function addQuizRecord(qid, concept, correct) {
  const state = load();
  state.latest[qid] = { concept, correct: !!correct, at: new Date().toISOString() };
  state.log.unshift({ qid, concept, correct: !!correct, at: new Date().toISOString() });
  if (state.log.length > 300) state.log.length = 300;
  save(state);
  // 广播给新手任务清单等监听者
  window.dispatchEvent(new CustomEvent('quiz-answer', { detail: { qid, concept, correct: !!correct } }));
}
export function clearQuizRecords() {
  save({ latest: {}, log: [] });
}
// 概念掌握度：每题取最近一次结果，按概念聚合 solved/total
export function getMastery() {
  const state = load();
  const totals = {};
  for (const group of Object.values(QUESTIONS)) for (const q of group) totals[q.concept] = (totals[q.concept] || 0) + 1;
  const solved = {};
  for (const { concept, correct } of Object.values(state.latest)) {
    if (!correct) continue;
    solved[concept] = (solved[concept] || 0) + 1;
  }
  return Object.keys(totals).map((concept) => ({ concept, solved: solved[concept] || 0, total: totals[concept] }));
}
// 错题本：最近一次答错的题（inmodule 占位题不在题库 UI 里，跳过）
export function getWrongQuestions() {
  const s = load();
  const byId = new Map();
  for (const [group, qs] of Object.entries(QUESTIONS)) for (const q of qs) if (q.type !== 'inmodule') byId.set(q.qid, { q, group });
  return Object.entries(s.latest)
    .filter(([qid, r]) => !r.correct && byId.has(qid))
    .map(([qid, r]) => ({ ...byId.get(qid), record: r }))
    .sort((a, b) => String(b.record.at || '').localeCompare(String(a.record.at || '')));
}

export function getHistory() {
  return load().log;
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- 渲染：一组题挂进一个宿主元素，答对锁题，答错留错误标记并给"去操作"引导 ----------
// onAction(act)：反馈里「→ 去验证」按钮的回调（由调用方提供：切换视图/滚动到画布）
export function renderQuiz(host, questions, stateEl, onAction, onAnswered) {
  const solvedAt = new Set();
  const list = questions.filter((q) => q.type !== 'inmodule'); // 占位题由模块内的看图报数作答
  const updateState = () => {
    if (!stateEl) return;
    const done = solvedAt.size === list.length;
    stateEl.textContent = done ? '已完成' : `已答对 ${solvedAt.size} / ${list.length}`;
    stateEl.style.color = done ? 'var(--cyan)' : 'var(--amber)';
  };
  // 数值答案：接受数字、分数（1/4）和中文负号
  const parseAnswer = (raw) => {
    const t = String(raw).trim().replace(/[−–—]/g, '-').replace(/[,，\s]/g, '');
    if (!t) return NaN;
    const m = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(t);
    return m ? Number(m[1]) / Number(m[2]) : Number(t);
  };
  host.innerHTML = list.map((q, qi) => `
    <div class="quiz-block" data-qi="${qi}">
      <p class="quiz-prompt">${esc(q.prompt)}${q.type === 'numeric' ? '<span class="quiz-type">数值闯关</span>' : ''}</p>
      ${q.type === 'numeric'
    ? `<div class="numeric-row"><input type="text" inputmode="text" data-numeric aria-label="填写答案" placeholder="填数字" autocomplete="off" /><span class="numeric-unit">${esc(q.unit || '')}</span><button class="numeric-check">检查</button></div>`
    : `<div class="task-options">${q.options.map((o, oi) => `<button data-oi="${oi}">${esc(o.label)}</button>`).join('')}</div>`}
      <div class="task-feedback"></div>
    </div>`).join('');

  const goHtml = (q) => (q.go ? `<button class="quiz-go" data-act="${esc(q.go.act)}">→ ${esc(q.go.label)}</button>` : '');
  const checkNumeric = (check) => {
    const block = check.closest('.quiz-block');
    const q = list[Number(block.dataset.qi)];
    const input = block.querySelector('[data-numeric]');
    if (input.disabled) return;
    const val = parseAnswer(input.value);
    const ok = Number.isFinite(val) && Math.abs(val - q.answer) <= (q.tol ?? 0);
    addQuizRecord(q.qid, q.concept, ok);
    onAnswered?.(q.qid, ok);
    const feedback = block.querySelector('.task-feedback');
    if (ok) {
      input.disabled = true;
      input.classList.remove('incorrect');
      input.classList.add('correct');
      feedback.classList.remove('error');
      feedback.innerHTML = esc(q.explain) + goHtml(q);
      solvedAt.add(q.qid);
      updateState();
    } else {
      input.classList.add('incorrect');
      feedback.classList.add('error');
      feedback.innerHTML = Number.isFinite(val) ? esc(q.retry || '还不对，再算一遍。') : '先填一个数字，再点检查。';
    }
  };
  host.addEventListener('click', (ev) => {
    const goBtn = ev.target.closest('.quiz-go');
    if (goBtn) { onAction?.(goBtn.dataset.act); return; }
    const check = ev.target.closest('.numeric-check');
    if (check) { checkNumeric(check); return; }
    const btn = ev.target.closest('.task-options button');
    if (!btn || btn.disabled) return;
    const block = btn.closest('.quiz-block');
    const q = list[Number(block.dataset.qi)];
    const opt = q.options[Number(btn.dataset.oi)];
    const feedback = block.querySelector('.task-feedback');
    const buttons = [...block.querySelectorAll('.task-options button')];
    addQuizRecord(q.qid, q.concept, opt.correct);
    onAnswered?.(q.qid, opt.correct);
    if (opt.correct) {
      btn.classList.remove('incorrect');
      btn.classList.add('correct');
      buttons.forEach((b) => { b.disabled = true; });
      feedback.classList.remove('error');
      feedback.innerHTML = esc(opt.explain) + goHtml(q);
      solvedAt.add(q.qid);
      updateState();
    } else {
      btn.classList.add('incorrect');
      feedback.classList.add('error');
      feedback.innerHTML = esc(opt.explain) + goHtml(q);
    }
  });
  host.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || !ev.target.matches('[data-numeric]')) return;
    ev.preventDefault();
    checkNumeric(ev.target);
  });
  // 刷新/切页回来时，把上次已经答对的题恢复成「已答对」并锁定
  const prior = load().latest;
  list.forEach((q, qi) => {
    const rec = prior[q.qid];
    if (!rec || !rec.correct) return;
    const block = host.querySelector(`.quiz-block[data-qi="${qi}"]`);
    if (!block) return;
    let why = q.explain || '';
    if (q.type === 'numeric') {
      const input = block.querySelector('[data-numeric]');
      if (input) { input.disabled = true; input.classList.add('correct'); }
    } else {
      const oi = q.options.findIndex((o) => o.correct);
      const btn = block.querySelector(`[data-oi="${oi}"]`);
      if (btn) btn.classList.add('correct');
      block.querySelectorAll('.task-options button').forEach((b) => { b.disabled = true; });
      if (oi >= 0) why = q.options[oi].explain || why;
    }
    const fb = block.querySelector('.task-feedback');
    fb.classList.remove('error');
    fb.innerHTML = esc(why) + goHtml(q);
    solvedAt.add(q.qid);
  });
  updateState();
}

export function initLatticeQuiz(onAction) {
  const host = $('#latticeQuizHost');
  if (host) renderQuiz(host, QUESTIONS.lattice, $('#latticeQuizState'), onAction);
}
export function initExponentialQuiz(onAction) {
  const host = $('#expQuizHost');
  if (host) renderQuiz(host, QUESTIONS.exponential, $('#expQuizState'), onAction);
}
export function initPhononQuiz(onAction) {
  const host = $('#phononQuizHost');
  if (host) renderQuiz(host, QUESTIONS.phonon, $('#phononQuizState'), onAction);
}
export function initFormulaQuiz(onAction) {
  const host = $('#formulaQuizHost');
  if (host) renderQuiz(host, QUESTIONS.formula, $('#formulaQuizState'), onAction);
}
export function initBandQuiz(onAction) {
  const host = $('#bandQuizHost');
  if (host) renderQuiz(host, QUESTIONS.band, $('#bandQuizState'), onAction);
}
export function initDiffractionQuiz(onAction) {
  const host = $('#diffQuizHost');
  if (host) renderQuiz(host, QUESTIONS.diff, $('#diffQuizState'), onAction);
}
export function initFTQuiz(onAction) {
  const host = $('#ftQuizHost');
  if (host) renderQuiz(host, QUESTIONS.ft, $('#ftQuizState'), onAction);
}
export function initCellQuiz(onAction) {
  const host = $('#cellQuizHost');
  if (host) renderQuiz(host, QUESTIONS.cell, $('#cellQuizState'), onAction);
}
export function initMillerQuiz(onAction) {
  const host = $('#millerQuizHost');
  if (host) renderQuiz(host, QUESTIONS.miller, $('#millerQuizState'), onAction);
}
// 按知识点取题：笔记对照页的「测一测」用
export function initBondQuiz(onAction) {
  const host = $('#bondQuizHost');
  if (host) renderQuiz(host, QUESTIONS.bond, $('#bondQuizState'), onAction);
}
export function initLattQuiz(onAction) {
  const host = $('#lattQuizHost');
  if (host) renderQuiz(host, QUESTIONS.latt, $('#lattQuizState'), onAction);
}
export function initThermalQuiz(onAction) {
  const host = $('#thermalQuizHost');
  if (host) renderQuiz(host, QUESTIONS.thermal, $('#thermalQuizState'), onAction);
}
export function initBlochQuiz(onAction) {
  const host = $('#blochQuizHost');
  if (host) renderQuiz(host, QUESTIONS.bloch, $('#blochQuizState'), onAction);
}
export function initSemiQuiz(onAction) {
  const host = $('#semiQuizHost');
  if (host) renderQuiz(host, QUESTIONS.semi, $('#semiQuizState'), onAction);
}
export function initSymmetryQuiz(onAction) {
  const host = $('#symQuizHost');
  if (host) renderQuiz(host, QUESTIONS.symmetry, $('#symQuizState'), onAction);
}
export function questionsById(ids) {
  const all = Object.values(QUESTIONS).flat();
  return ids.map((id) => all.find((q) => q.qid === id)).filter(Boolean);
}
// AI 出题（app.js 把 AI 返回的 JSON 映射为题目对象后调用）；判题与记录仍走本地 renderQuiz
export function renderAdaptedQuestion(host, question, onAction) {
  if (host) renderQuiz(host, [question], null, onAction);
}
