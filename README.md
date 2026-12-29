# dsh-agnes-video-studio

面向 **DeepSeek Harness（DSH 0.1.x–0.4.0+）** 的**严格 0-Token** Agnes AI 免费视频生成台插件。

* **严格 0 上下文占用**：不注册任何 LLM 对话工具、不注入任何 System Prompt，零上下文消耗。
* **收在插件设置页，不占左侧栏**：安装后直接在 `插件 → 我的 → dsh-agnes-video-studio → 设置` 打开完整可视化生成台（同时自动同步 DSH 深/浅色主题）。
* **免费 Agnes 视频全模式**：默认接入 `agnes-video-2.5-flash`（自动锁定 `720P` 防 HTTP 400），支持 `文生视频`、`首尾帧`、`多图音参考`，并内置免费首帧生图（`agnes-image-2.5-flash`）。
* **免费档工程增强**：国内/国际双节点一键切换、RPM 限流队列、多免费 Key 429 自动热切、Node 宿主直下 MP4 落盘（无 Windows 沙箱弹窗）、内置 HTTP Range 流式画廊（悬停静音预览 / 灯箱播放 / 可选 FFmpeg 尾帧续拍）。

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
