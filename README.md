# 智标决策工作台

面向乳品与食品制造企业的**标准智能调用、多维条款比对与成本差异决策平台**（通用行业口径，不含特定企业标识）。

支持两种运行方式：**在线公网托管演示（GitHub + Vercel / Cloudflare Pages，最推荐给领导汇报）** 与 **本机一键启动**。

---

## 方式一：GitHub + Vercel 免费托管（最推荐给领导演示）

部署后直接获得一个公网 HTTPS 网址，领导在手机、iPad 或会议室电脑点开即可使用，且你的大模型 API Key 保存在服务端环境变量里不会泄露。

### 3 步上线
1. **推送代码到 GitHub**（本地已为你初始化好 Git 仓库并严格忽略 `.env` 密钥文件）：
   - 打开 https://github.com/new 创建一个新仓库（例如 `smart-standard-workbench`，建议选 **Private 私有仓库**，Vercel 免费版同样支持导入私有仓库）。
   - 在本目录终端执行（把 `<你的仓库地址>` 换为新建仓库的 HTTPS 地址）：
     ```bash
     git remote add origin https://github.com/zdw178/smart-standard-workbench.git
     git branch -M main
     git push -u origin main
     ```
2. **导入 Vercel 一键免费部署**：
   - 打开 https://vercel.com → 用 GitHub 账号登录 → 点 **Add New → Project** → 选择刚推送的仓库。
   - **Framework Preset** 会自动识别为 `Vite`（已配置 `vercel.json`）。
3. **配置云端环境变量（可选，配完领导免填直接用 DeepSeek）**：
   - 在 Vercel 部署页面的 **Environment Variables** 中添加：
     - `LLM_BASE_URL` = `https://api.deepseek.com/v1`
     - `LLM_MODEL` = `deepseek-chat`
     - `LLM_API_KEY` = `你的 DeepSeek API Key`
   - 点击 **Deploy**，约 30 秒即可获得公网演示网址！

> **也支持 Cloudflare Pages**：连接同一 GitHub 仓库，Build command 填 `npm run build`，Build output directory 填 `dist` 即可直接发布纯静态演示版（内置智能决策推理引擎 + 浏览器端直接解析 Word/Excel/TXT，零后端即可运行）。

---

## 方式二：本机一键启动

双击项目根目录下的 `启动智标决策工作台.cmd` 即可自动启动并在浏览器打开 `http://127.0.0.1:8890`。

- 再次双击会自动替换旧进程，避免端口冲突；
- 关闭黑色启动窗口即可完整停止服务。

---

## 领导汇报 3 分钟演示路线图

1. **第 1 分钟（决策总览）**：切换 3 大乳品实战场景（如「低温鲜奶：企标 → 高端会员商超定制标准」），直接展示 4 张高管 KPI 卡（单吨成本差、年化总影响、差异条款数、合规压力）。
2. **第 2 分钟（标准调用与成本沙盘）**：
   - 进入「标准调用比对」，点击任意差异项滑出「原文依据抽屉」证明有据可查；
   - 进入「成本测算沙盘」，现场拖动 **年产量 / 原奶单价 / 检验费** 滑块，实时联动图表和产能敏感性表，一键「导出决策简报」打印为 PDF。
3. **第 3 分钟（AI 决策副驾驶 + 拖拽真文档）**：
   - 在右侧点击高管追问（如“如果只采纳冷链要求、蛋白质维持企标一年能省多少钱？”），展示 Agent 4 步工具调用链路与精确决策建议；
   - 进入「标准文档库」直接拖入 Word / Excel / TXT 文档，数秒内自动抽取指标并加入对比。
