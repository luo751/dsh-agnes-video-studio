# dsh-agnes-video-studio

面向 **DeepSeek Harness（DSH 0.1.x–0.4.0+）** 的 **对话 0-Token** Agnes AI 免费视频与生图工作台插件。

* **平时对话严格 0 上下文占用**：不注册任何 LLM 对话工具、不注入任何 System Prompt，零上下文污染。
* **收在插件设置页，不占左侧栏**：安装后直接在 `插件 → 我的 → dsh-agnes-video-studio → 设置` 打开完整可视化工作台（自动同步 DSH 深/浅色主题）。
* **免费 Agnes 视频生成**：默认接入 `agnes-video-2.5-flash`（自动锁定 `720P` 防 HTTP 400），支持 `文生视频`、`首尾帧`、`多图音参考`（最多 5 图 + 3 音）。
* **免费 Agnes 生图与图生图编辑**：支持 `agnes-image-2.5-flash` / `2.1-flash`，涵盖文生图、`1K/2K/3K/4K` 清晰度、8 种画幅比例、多图参考编辑，以及独立图片画廊与灯箱，并可一键将成图转为视频首帧/尾帧/参考图。
* **可选 DSH 已接入模型提示词优化 + 🌐 联网查设定 + Token 用量统计**：在视频与生图面板内可自由选择 DSH 中已配置的大模型一键优化提示词，支持开启 **「🌐 联网查设定」**（**同时并行调用 DSH 原生 `ctx.web` 搜索（如 DeepSeek 搜索或已装免费搜索插件）与萌娘百科 / Bing / 维基百科**，合并去重后交由 DSH 模型写入视觉细节），并在右上角「🪙 优化用量」实时查看按模型汇总与逐条 Token 消耗明细。
* **本地「🎭 角色库」**：保存常用角色的 1–3 张清晰立绘与外貌特征词（支持一键联网自动提炼外貌词），生图或生视频时点一下角色标签即可自动带入立绘参考图与特征词，大幅提升特定角色还原度与跨镜头一致性。
* **免费档工程增强（v0.4.0 安全与可靠性加固）**：
  * 国内/国际双节点切换、RPM 限流队列、多免费 Key 429 自动热切、队列满载自动抢位重试，以及生图队列最大并发上限（默认 2）与节流控制；
  * Node 宿主直下 MP4/图片落盘至固定目录 `~/.dsh/agnes-video-studio/media`（不随 `process.cwd()` 漂移，自动向下兼容历史旧目录中的媒体文件与角色立绘）；
  * 严格的本地媒体边界与后缀白名单校验（拦截非媒体文件与 `config.json`/`history.json`）、全量 WebUI HTML 转义与同源 `postMessage` 白名单；
  * HTTP Range 流生命周期安全保护、SSE 断线重连自动状态补齐、`Esc` 快捷键关闭灯箱/抽屉、Windows 抗抖动原子写与设置页一键清理未引用缓存。

## 快速开始

### 1. 直接安装到 DeepSeek Harness（推荐）

* **DSH 桌面端**：打开 `插件 → 添加插件`，输入 npm 包名 `dsh-agnes-video-studio` 或 GitHub 仓库地址 `https://github.com/luo751/dsh-agnes-video-studio`，安装完成后重启客户端。
* **DSH Web / CLI**：
  ```bash
  # 从 npm 安装
  dsh plugin --profile web add dsh-agnes-video-studio

  # 或从 GitHub 安装
  dsh plugin --profile web add github:luo751/dsh-agnes-video-studio
  ```

### 2. 从源码构建（可选）

```bash
npm install
npm run build
npm test
```

### 3. 配置免费 Agnes API Key

1. 访问 Agnes AI 控制台（国内站 `https://platform.agnes-ai.cn`，国际站 `https://apihub.agnes-ai.com`）创建免费 API Key。
2. 打开 DSH：`插件 → 我的 → dsh-agnes-video-studio → 设置`。
3. 点击右上角 **「⚙ 设置与 Key 池」**，粘贴 API Key（可添加多个免费 Key 自动轮切），点击「测试当前节点连通性」后即可开始生成。

### 4. 独立浏览器启动（开发/调试）

```bash
npm run start:standalone
```
默认监听 `http://127.0.0.1:18923/`。
