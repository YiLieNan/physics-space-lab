// quiz.js —— 预测-判题微闭环：先预测，再操作，答错时告诉学习者去哪个视图验证什么。
// 判题结果只存本机 localStorage（physics-space-quiz-v1），学习记录页按"概念"聚合掌握度。
// 设计红线：解释必须对应真实模型行为（与 crystal-model.js / 物理模型校验.md 一致），AI 不参与判题。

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
      go: { act: 'reciprocal', label: '去切到 BCC 看看' },
      options: [
        { label: '截角八面体（14 个面）', correct: true, explain: '正确。BCC 的倒格子是 FCC，其 WS 胞为截角八面体——6 个正方形面 + 8 个正六边形面。' },
        { label: '立方体', correct: false, explain: '立方体是 SC 的第一布里渊区。BCC 的倒格子是 FCC，WS 胞要复杂一级。' },
        { label: '菱形十二面体', correct: false, explain: '菱形十二面体是 FCC 晶体的第一布里渊区。注意区分：BCC↔截角八面体，FCC↔菱形十二面体。' }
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
        { label: '变得更尖锐', correct: false, explain: '反了——段越长分辨率越高。短截 lose 频率信息，峰反而变宽。' },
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
  return { latest: s.latest, log: s.log };
}
// 每日挑战选题：真正随学习进度自适应——
// ① 最近答错的优先；② 没做过的里，优先"最近 3 天学过的模块"；③ 全掌握则按最久未学的模块复习
const MODULE_NAMES = {
  lattice: '晶格与倒格子',
  exponential: '指数与复指数',
  phonon: '声子与色散',
  formula: '公式实验台',
  band: '能带与费米面',
  ft: '倒格子与傅里叶',
  diff: '衍射与布拉格'
};
export function pickDailyQuestion() {
  const s = load();
  const all = Object.entries(QUESTIONS).flatMap(([group, qs]) => qs.map((q) => ({ q, group })));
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
export function getHistory() {
  return load().log;
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- 渲染：一组题挂进一个宿主元素，答对锁题，答错留错误标记并给"去操作"引导 ----------
// onAction(act)：反馈里「→ 去验证」按钮的回调（由调用方提供：切换视图/滚动到画布）
export function renderQuiz(host, questions, stateEl, onAction) {
  const solvedAt = new Set();
  const updateState = () => {
    if (!stateEl) return;
    const done = solvedAt.size === questions.length;
    stateEl.textContent = done ? '已完成' : `已答对 ${solvedAt.size} / ${questions.length}`;
    stateEl.style.color = done ? 'var(--cyan)' : 'var(--amber)';
  };
  host.innerHTML = questions.map((q, qi) => `
    <div class="quiz-block" data-qi="${qi}">
      <p class="quiz-prompt">${esc(q.prompt)}</p>
      <div class="task-options">
        ${q.options.map((o, oi) => `<button data-oi="${oi}">${esc(o.label)}</button>`).join('')}
      </div>
      <div class="task-feedback"></div>
    </div>`).join('');

  host.addEventListener('click', (ev) => {
    const goBtn = ev.target.closest('.quiz-go');
    if (goBtn) { onAction?.(goBtn.dataset.act); return; }
    const btn = ev.target.closest('.task-options button');
    if (!btn || btn.disabled) return;
    const block = btn.closest('.quiz-block');
    const q = questions[Number(block.dataset.qi)];
    const opt = q.options[Number(btn.dataset.oi)];
    const feedback = block.querySelector('.task-feedback');
    const buttons = [...block.querySelectorAll('.task-options button')];
    addQuizRecord(q.qid, q.concept, opt.correct);
    const goHtml = q.go ? `<button class="quiz-go" data-act="${esc(q.go.act)}">→ ${esc(q.go.label)}</button>` : '';
    if (opt.correct) {
      btn.classList.remove('incorrect');
      btn.classList.add('correct');
      buttons.forEach((b) => { b.disabled = true; });
      feedback.classList.remove('error');
      feedback.innerHTML = esc(opt.explain) + goHtml;
      solvedAt.add(q.qid);
      updateState();
    } else {
      btn.classList.add('incorrect');
      feedback.classList.add('error');
      feedback.innerHTML = esc(opt.explain) + goHtml;
    }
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
// AI 出题（app.js 把 AI 返回的 JSON 映射为题目对象后调用）；判题与记录仍走本地 renderQuiz
export function renderAdaptedQuestion(host, question, onAction) {
  if (host) renderQuiz(host, [question], null, onAction);
}
