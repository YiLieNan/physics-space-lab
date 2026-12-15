# 物理空间实验室

[![test](https://github.com/YiLieNan/physics-space-lab/actions/workflows/test.yml/badge.svg)](https://github.com/YiLieNan/physics-space-lab/actions/workflows/test.yml)

交互式固体物理学习工具。原生 JavaScript + Canvas 2D + ES Modules，零框架、零构建、零第三方依赖。

![桌面端](docs/screenshots/desktop.webp)

<p>
  <img src="docs/screenshots/mobile.webp" alt="手机端实验模式" width="30%" />
  <img src="docs/screenshots/landscape.webp" alt="手机横屏画布" width="66%" />
</p>

## 功能

- **20 个学习页面**：晶格与倒格子、原胞手术台、晶向与晶面、倒格子与傅里叶、衍射与布拉格、晶系与布拉维、固体的结合、CIF 查看器、指数与复指数、声子与色散、晶格振动、声子与热学性质、能带入门、能带理论、半导体、公式实验台、笔记对照、学习指南、期末模拟、学习记录。
- **234 道题**：预测题、选择题、数值题和推导闯关，答错给纠错和「去验证」跳转，答对记录掌握度。
- **60 个笔记知识点**：课堂笔记五章逐个对应到实验模式，动过手、答对题才亮状态。
- **错题本与备份**：最近一次答错的题自动进错题本，答对移出；学习记录和笔记动手记录可导出 / 导入 JSON。
- **AI 学伴**：可拖动浮窗，默认苏格拉底式追问，也可以切「直讲」；对话默认只存本机，可选云同步。
- **期末模拟**：按齐鲁工业大学 2023–2024 第一学期《固体物理》期末试卷整理的 28 题模拟，自动判分，证明题对照步骤自评。
- **手机实验模式**：底部「参数 / 读数 / 题目 / 全屏」抽屉、横屏全屏、软键盘避让。

## 运行

需要 Node.js 18+，项目没有 npm 依赖，不需要 `npm install`：

```bash
npm start        # http://127.0.0.1:3100
npm run dev      # 开发时自动重启
```

### 纯静态部署

`public/` 是完整静态站点，资源全部使用相对路径，可以直接放到 GitHub Pages、Cloudflare Pages 或 Nginx 的任意子目录。

纯静态模式下实验、题库、笔记、期末模拟、本地记录和自带 API Key 的 AI 学伴都能用；账号登录和云同步需要运行 `node server.mjs`。

### 可选：账号与云同步

```bash
node server.mjs
```

`server.mjs` 同样零第三方依赖，数据写在 `data/`（已被 `.gitignore` 忽略）。邮箱验证码配置按 `mail.example.json` 的格式放到 `data/auth/mail.json`；未配置时验证码会直接返回给请求方，只适合本机调试。公网部署请使用 HTTPS，不要把 `data/` 放进 Web 根目录或提交到仓库。

## AI 学伴

AI 学伴不经过项目方服务器：在设置里填任意 OpenAI 兼容接口的 Base URL、模型名和 API Key，请求从浏览器直接发往你选择的服务商。

- 默认苏格拉底式追问：一次只问一个问题，学生说「不知道」就拆成二选一，连续两轮答不上才给结论。
- 可切换「直讲」：一句结论加两三句解释。
- 快捷回话：不知道 / 再提示一点 / 换个说法 / 举个例子 / 直接告诉我。
- API Key 只存在当前浏览器的 localStorage，不参与云同步；判分和物理计算由本地模型负责，AI 不参与判题。

## 数据与隐私

学习记录、错题本、笔记动手状态默认只存当前浏览器（localStorage）；云同步默认关闭，开启后也只同步学习状态和可选的学伴对话。仓库不包含真实用户数据、SMTP 凭据或 API Key。

## 目录

```text
public/            静态站点（index.html、app.js、styles.css、js/ 模型与各实验页）
server.mjs         零依赖 Node 服务：静态站 + 账号/同步 API
tests/             六套模型测试 + 静态结构检查 tests/check-ids.py
docs/              截图与物理模型核对文档
VERSION            版本号（发布脚本会统一 ?v=）
```

## 测试

```bash
npm test
```

依次运行语法检查、六套模型测试（晶体结构、固体结合、晶格振动、热学、能带、半导体）和静态结构检查（页面 section 结构、id 引用、qid、知识点登记、路由前缀）。GitHub Actions 在 push / PR 时自动运行同一套测试。

## 物理口径与已知简化

这是教学工具，不是专业晶体结构计算软件。公式和边界核对见 [docs/物理模型校验.md](docs/物理模型校验.md)。

已知简化：紧束缚只取最近邻；半导体电阻率只估本征导电；HCP 按理想 c/a；粉末衍射强度为定性相对值；近自由电子平面波数量可调以观察收敛。

期末模拟中的 28 道题整理自齐鲁工业大学 2023–2024 第一学期《固体物理》期末试卷，仅用于学习交流。

## 许可证

[MIT](LICENSE) © 2026 YiLieNan
