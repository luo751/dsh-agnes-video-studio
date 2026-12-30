export function renderWebUiHtml(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Agnes 免费视频与生图工作台</title>
<style>
  :root {
    --bg-base: var(--dsw-alias-bg-base, #ffffff);
    --bg-card: var(--dsw-alias-bg-layer-1, #f7f8fa);
    --bg-elev: var(--dsw-alias-bg-layer-2, #eef1f5);
    --border: var(--dsw-alias-border-l2, #e2e6ee);
    --border-strong: var(--dsw-alias-border-l3, #cfd6e2);
    --text-1: var(--dsw-alias-label-primary, #171a20);
    --text-2: var(--dsw-alias-label-secondary, #535c6b);
    --text-3: var(--dsw-alias-label-tertiary, #7f8898);
    --hover: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.04));
    --accent: var(--dsw-alias-state-business-primary, #2563eb);
    --accent-soft: rgba(37, 99, 235, 0.12);
    --danger: var(--dsw-alias-state-error-primary, #dc2626);
    --success: #16a34a;
    --warn: #d97706;
    --radius: 10px;
    --radius-sm: 7px;
  }
  html[data-theme="dark"] {
    --bg-base: var(--dsw-alias-bg-base, #111318);
    --bg-card: var(--dsw-alias-bg-layer-1, #181b22);
    --bg-elev: var(--dsw-alias-bg-layer-2, #222631);
    --border: var(--dsw-alias-border-l2, #2a303d);
    --border-strong: var(--dsw-alias-border-l3, #3a4254);
    --text-1: var(--dsw-alias-label-primary, #f1f4f9);
    --text-2: var(--dsw-alias-label-secondary, #aeb7c6);
    --text-3: var(--dsw-alias-label-tertiary, #7b8496);
    --hover: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.06));
    --accent-soft: rgba(59, 130, 246, 0.2);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    background: var(--bg-base);
    color: var(--text-1);
    font-size: 13px;
    line-height: 1.5;
    height: 100vh;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  button, input, select, textarea { font: inherit; color: inherit; }
  button { cursor: pointer; border: none; background: transparent; }

  /* Header */
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 16px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-base);
    flex-shrink: 0;
    gap: 10px;
    flex-wrap: wrap;
  }
  .brand { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .brand h1 { font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
  .pill {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 500;
    background: var(--bg-elev); color: var(--text-2); border: 1px solid var(--border);
  }
  .pill.zero { background: rgba(22, 163, 74, 0.12); color: var(--success); border-color: rgba(22, 163, 74, 0.25); }
  .pill.warn { background: rgba(217, 119, 6, 0.12); color: var(--warn); border-color: rgba(217, 119, 6, 0.25); }
  .top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    padding: 6px 11px; border-radius: var(--radius-sm);
    border: 1px solid var(--border); background: var(--bg-card); color: var(--text-1);
    font-size: 12px; font-weight: 500; transition: all 0.15s ease;
  }
  .btn:hover { background: var(--bg-elev); border-color: var(--border-strong); }
  .btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .btn.primary:hover { filter: brightness(1.08); }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn.danger { color: var(--danger); }
  .btn.sm { padding: 4px 8px; font-size: 11px; }

  /* Main 2-column layout */
  .workspace {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 385px 1fr;
    overflow: hidden;
  }
  @media (max-width: 880px) {
    body { height: auto; overflow: auto; }
    .workspace { grid-template-columns: 1fr; overflow: visible; }
  }

  /* Left Studio Panel */
  .studio-col {
    border-right: 1px solid var(--border);
    background: var(--bg-card);
    overflow-y: auto;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .tabs {
    display: grid; grid-template-columns: 1fr 1fr; gap: 4px;
    background: var(--bg-elev); padding: 3px; border-radius: var(--radius-sm);
  }
  .tab-btn {
    padding: 6px 8px; border-radius: 5px; font-size: 12px; font-weight: 500;
    color: var(--text-2); transition: all 0.15s;
  }
  .tab-btn.active { background: var(--bg-base); color: var(--text-1); box-shadow: 0 1px 2px rgba(0,0,0,0.08); }

  .mode-bar { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .mode-bar.two { grid-template-columns: repeat(2, 1fr); }
  .mode-btn {
    padding: 7px 6px; border-radius: var(--radius-sm); font-size: 12px;
    border: 1px solid var(--border); background: var(--bg-base); color: var(--text-2);
    transition: all 0.15s;
  }
  .mode-btn.active { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }

  .field { display: flex; flex-direction: column; gap: 5px; }
  .field label { font-size: 12px; font-weight: 500; color: var(--text-2); display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  .field .hint { font-size: 11px; color: var(--text-3); font-weight: 400; }
  textarea, input[type="text"], input[type="password"], input[type="number"], select {
    width: 100%; padding: 7px 10px; border-radius: var(--radius-sm);
    border: 1px solid var(--border); background: var(--bg-base); color: var(--text-1);
    outline: none; transition: border-color 0.15s;
  }
  textarea:focus, input:focus, select:focus { border-color: var(--accent); }
  textarea { resize: vertical; min-height: 82px; }

  .opt-bar {
    display: flex; flex-direction: column; gap: 6px;
    padding: 8px; border-radius: var(--radius-sm);
    background: var(--bg-base); border: 1px solid var(--border);
  }
  .opt-row { display: flex; align-items: center; gap: 5px; }
  .opt-row select { padding: 4px 6px; font-size: 11px; }
  .opt-meta { font-size: 11px; color: var(--text-3); display: flex; justify-content: space-between; gap: 6px; }

  .chips { display: flex; flex-wrap: wrap; gap: 5px; }
  .chip {
    padding: 2px 8px; border-radius: 999px; font-size: 11px;
    border: 1px solid var(--border); background: var(--bg-base); color: var(--text-2);
  }
  .chip:hover { border-color: var(--accent); color: var(--accent); }

  .ratio-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
  .ratio-row.four { grid-template-columns: repeat(4, 1fr); }
  .ratio-btn {
    padding: 5px 4px; border-radius: 6px; font-size: 11px;
    border: 1px solid var(--border); background: var(--bg-base); color: var(--text-2);
  }
  .ratio-btn.active { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }

  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }

  /* Upload drop slots */
  .upload-box {
    border: 1px dashed var(--border-strong); border-radius: var(--radius-sm);
    background: var(--bg-base); padding: 10px; text-align: center;
    position: relative; transition: border-color 0.15s;
  }
  .upload-box:hover { border-color: var(--accent); }
  .upload-box img { width: 100%; max-height: 105px; object-fit: cover; border-radius: 5px; display: block; margin-bottom: 6px; }
  .upload-box .upload-label { font-size: 11px; color: var(--text-2); }
  .upload-actions { display: flex; justify-content: center; gap: 6px; margin-top: 6px; flex-wrap: wrap; }

  .ref-list { display: flex; flex-direction: column; gap: 6px; }
  .ref-item {
    display: flex; align-items: center; gap: 8px; padding: 6px 8px;
    border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--bg-base);
  }
  .ref-item img { width: 38px; height: 38px; object-fit: cover; border-radius: 4px; flex-shrink: 0; }
  .ref-meta { flex: 1; min-width: 0; }
  .ref-meta .tag { font-size: 11px; color: var(--accent); font-weight: 600; }
  .ref-meta .name { font-size: 11px; color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* Right Column: Queue + Dual Gallery */
  .content-col {
    overflow-y: auto;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
  .section-head {
    display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
  }
  .section-head h2 { font-size: 14px; font-weight: 600; }
  .gallery-tabs {
    display: inline-flex; gap: 4px; background: var(--bg-elev); padding: 3px; border-radius: var(--radius-sm);
  }
  .gallery-tab {
    padding: 5px 10px; border-radius: 5px; font-size: 12px; font-weight: 500; color: var(--text-2);
  }
  .gallery-tab.active { background: var(--bg-base); color: var(--text-1); box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
  .filter-bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .filter-bar input { width: 165px; padding: 5px 8px; font-size: 12px; }

  /* Active Queue */
  .queue-list { display: flex; flex-direction: column; gap: 8px; }
  .queue-card {
    border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-card);
    padding: 10px 12px; display: flex; flex-direction: column; gap: 6px;
  }
  .queue-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .queue-prompt { font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
  .progress-track { height: 5px; border-radius: 999px; background: var(--bg-elev); overflow: hidden; }
  .progress-fill { height: 100%; background: var(--accent); transition: width 0.3s ease; }
  .queue-meta { display: flex; align-items: center; justify-content: space-between; font-size: 11px; color: var(--text-2); gap: 8px; }

  /* Gallery Grid */
  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(248px, 1fr));
    gap: 12px;
  }
  .media-card {
    border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-card);
    overflow: hidden; display: flex; flex-direction: column; transition: border-color 0.15s;
  }
  .media-card:hover { border-color: var(--border-strong); }
  .media-thumb {
    position: relative; aspect-ratio: 16/9; background: #0b0d12; cursor: pointer; overflow: hidden;
    display: flex; align-items: center; justify-content: center;
  }
  .media-thumb video, .media-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .media-thumb .placeholder { padding: 14px; text-align: center; color: #94a3b8; font-size: 12px; }
  .media-badges {
    position: absolute; top: 6px; left: 6px; right: 6px; display: flex; justify-content: space-between; pointer-events: none;
  }
  .vbadge {
    padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 600;
    background: rgba(0,0,0,0.68); color: #fff; backdrop-filter: blur(4px);
  }
  .vbadge.ok { background: rgba(22, 163, 74, 0.85); }
  .vbadge.err { background: rgba(220, 38, 38, 0.88); }
  .media-body { padding: 10px; display: flex; flex-direction: column; gap: 7px; flex: 1; }
  .media-prompt {
    font-size: 12px; color: var(--text-1);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    min-height: 36px;
  }
  .media-err { font-size: 11px; color: var(--danger); background: rgba(220, 38, 38, 0.08); padding: 5px 7px; border-radius: 5px; }
  .media-sub { font-size: 11px; color: var(--text-3); display: flex; justify-content: space-between; gap: 6px; }
  .media-actions { display: flex; flex-wrap: wrap; gap: 5px; margin-top: auto; }

  .empty-state {
    border: 1px dashed var(--border-strong); border-radius: var(--radius);
    padding: 36px 20px; text-align: center; color: var(--text-3);
  }

  /* Drawers & Lightboxes */
  .backdrop {
    position: fixed; inset: 0; background: rgba(0,0,0,0.52); z-index: 50;
    display: none; align-items: center; justify-content: center;
  }
  .backdrop.open { display: flex; }
  .drawer {
    position: fixed; top: 0; right: 0; bottom: 0; width: min(460px, 94vw);
    background: var(--bg-base); border-left: 1px solid var(--border);
    z-index: 60; padding: 16px; overflow-y: auto; display: none; flex-direction: column; gap: 14px;
    box-shadow: -8px 0 28px rgba(0,0,0,0.22);
  }
  .drawer.open { display: flex; }
  .key-row {
    border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 8px 10px;
    background: var(--bg-card); display: flex; flex-direction: column; gap: 5px;
  }
  .key-row-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }

  .stat-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .stat-card {
    border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--bg-card);
    padding: 10px 12px;
  }
  .stat-card .k { font-size: 11px; color: var(--text-3); }
  .stat-card .v { font-size: 18px; font-weight: 700; margin-top: 2px; }

  .lightbox-box {
    width: min(920px, 92vw); max-height: 90vh; background: var(--bg-base);
    border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden;
    display: flex; flex-direction: column;
  }
  .lightbox-box video, .lightbox-box img { width: 100%; max-height: 68vh; object-fit: contain; background: #000; display: block; }
  .lightbox-foot { padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }

  .toast {
    position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
    background: #171a20; color: #fff; padding: 8px 14px; border-radius: 8px;
    font-size: 12px; z-index: 90; opacity: 0; pointer-events: none; transition: opacity 0.2s;
  }
  .toast.show { opacity: 1; }
  .hidden { display: none !important; }
</style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <h1>Agnes 免费视频与生图工作台</h1>
      <span class="pill zero">对话 0 Token</span>
      <span class="pill" id="regionBadge">国内站</span>
      <span class="pill" id="keyCountBadge">未配置 Key</span>
    </div>
    <div class="top-actions">
      <button class="btn" id="openCharBtn" type="button">🎭 角色库 (<span id="topCharCount">0</span>)</button>
      <button class="btn" id="openUsageBtn" type="button">🪙 优化用量: <strong id="topUsageTokens">0</strong></button>
      <button class="btn" id="openSettingsBtn" type="button">⚙ 设置与 Key 池</button>
    </div>
  </header>

  <main class="workspace">
    <!-- Left Column: Studio Form -->
    <aside class="studio-col">
      <div class="tabs">
        <button class="tab-btn active" data-tab="video" type="button">🎬 生成视频</button>
        <button class="tab-btn" data-tab="image" type="button">🖼 生成图片</button>
      </div>

      <!-- VIDEO TAB -->
      <div id="tabVideo" style="display:flex;flex-direction:column;gap:11px;">
        <div class="mode-bar">
          <button class="mode-btn active" data-mode="text" type="button">文生视频</button>
          <button class="mode-btn" data-mode="keyframe" type="button">首尾帧</button>
          <button class="mode-btn" data-mode="reference" type="button">多图音参考</button>
        </div>

        <div class="field">
          <label>视频提示词 (Prompt) <span class="hint">中英文皆可</span></label>
          <textarea id="videoPrompt" placeholder="例如：夜雨里漂过水洼的纸船，暖黄路灯倒影，缓慢推近，电影感柔焦..."></textarea>
          <!-- DSH Model Prompt Optimizer -->
          <div class="opt-bar">
            <div class="opt-row">
              <select id="videoOptModel" title="选择 DSH 已接入模型" style="flex:1;"></select>
              <select id="videoOptStyle" style="width:94px;flex-shrink:0;">
                <option value="zh-cinematic">中文电影级</option>
                <option value="en-pro">英文专业版</option>
                <option value="refine">原意微调</option>
              </select>
              <button class="btn sm primary" id="videoOptBtn" type="button" style="flex-shrink:0;">✨ 优化</button>
              <button class="btn sm hidden" id="videoOptUndoBtn" type="button" style="flex-shrink:0;">↩ 撤回</button>
            </div>
            <div class="opt-row" style="gap:8px;">
              <label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--text-2);cursor:pointer;flex-shrink:0;">
                <input type="checkbox" id="videoOptWeb" /> 🌐 联网查设定
              </label>
              <input type="text" id="videoOptWebQuery" class="hidden" placeholder="可选：指定角色/作品名（留空自动提取）" style="padding:3px 7px;font-size:11px;" />
            </div>
            <div class="opt-row hidden" id="videoWebSourcesRow" style="flex-wrap:wrap;gap:8px;font-size:11px;color:var(--text-2);">
              <label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" data-web-src="dsh" checked /> DSH搜索</label>
              <label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" data-web-src="moegirl" checked /> 萌娘百科</label>
              <label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" data-web-src="bing" checked /> Bing</label>
              <label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" data-web-src="wikipedia" checked /> 维基百科</label>
            </div>
            <div class="opt-meta">
              <span id="videoOptInfo">使用 DSH 已接入模型优化提示词（按点击计费）</span>
            </div>
          </div>
          <div class="field" id="videoCharBarWrap">
            <label style="font-size:11px;">🎭 快捷带入角色 <button class="btn sm" id="videoManageCharBtn" type="button">+ 管理角色库</button></label>
            <div class="chips" id="videoCharChips"></div>
          </div>
          <div class="chips" id="promptChips">
            <button class="chip" type="button" data-add="电影级光效，浅景深">电影光效</button>
            <button class="chip" type="button" data-add="镜头缓慢向前推进">缓慢推镜</button>
            <button class="chip" type="button" data-add="固定机位，稳定构图">固定机位</button>
            <button class="chip" type="button" data-add="日系精致动漫风格">动漫风格</button>
            <button class="chip" type="button" data-add="赛博朋克霓虹雨夜">赛博雨夜</button>
            <button class="chip" type="button" data-add="清晨柔和自然日光">自然日光</button>
          </div>
        </div>

        <!-- Keyframe Inputs -->
        <div id="keyframeSection" class="hidden" style="display:flex;flex-direction:column;gap:8px;">
          <div class="grid-2">
            <div class="field">
              <label>首帧图 <span class="hint">必填</span></label>
              <div class="upload-box">
                <img id="firstFramePreview" class="hidden" alt="首帧" />
                <div class="upload-label" id="firstFrameLabel">点击上传首帧图</div>
                <input type="file" id="firstFrameInput" accept="image/*" class="hidden" />
                <div class="upload-actions">
                  <button class="btn sm" type="button" id="pickFirstFrameBtn">选择图片</button>
                  <button class="btn sm danger hidden" type="button" id="clearFirstFrameBtn">清除</button>
                </div>
              </div>
            </div>
            <div class="field">
              <label>尾帧图 <span class="hint">可选</span></label>
              <div class="upload-box">
                <img id="lastFramePreview" class="hidden" alt="尾帧" />
                <div class="upload-label" id="lastFrameLabel">点击上传尾帧图</div>
                <input type="file" id="lastFrameInput" accept="image/*" class="hidden" />
                <div class="upload-actions">
                  <button class="btn sm" type="button" id="pickLastFrameBtn">选择图片</button>
                  <button class="btn sm danger hidden" type="button" id="clearLastFrameBtn">清除</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Reference Inputs -->
        <div id="referenceSection" class="hidden" style="display:flex;flex-direction:column;gap:8px;">
          <div class="field">
            <label>参考图 (最多 5 张) <span class="hint">提示词可用 &lt;Picture 1&gt; 引用</span></label>
            <div class="ref-list" id="refImagesList"></div>
            <input type="file" id="refImageInput" accept="image/*" multiple class="hidden" />
            <button class="btn sm" type="button" id="addRefImageBtn">+ 添加参考图</button>
          </div>
          <div class="field">
            <label>参考音频 (最多 3 段) <span class="hint">提示词可用 &lt;Audio 1&gt; 引用</span></label>
            <div class="ref-list" id="refAudiosList"></div>
            <input type="file" id="refAudioInput" accept="audio/*" multiple class="hidden" />
            <button class="btn sm" type="button" id="addRefAudioBtn">+ 添加参考音频</button>
          </div>
        </div>

        <div class="grid-2">
          <div class="field">
            <label>视频模型</label>
            <select id="videoModelSelect">
              <option value="agnes-video-2.5-flash">agnes-video-2.5-flash (免费)</option>
              <option value="agnes-video-2.5">agnes-video-2.5</option>
              <option value="agnes-video-3.0-preview">agnes-video-3.0-preview</option>
              <option value="__custom__">自定义模型...</option>
            </select>
            <input type="text" id="videoModelCustom" class="hidden" placeholder="输入视频模型 ID" />
          </div>
          <div class="field">
            <label>分辨率 <span class="hint" id="sizeHint">Flash 锁定 720P</span></label>
            <select id="videoSizeSelect">
              <option value="720P">720P</option>
              <option value="1080P">1080P</option>
              <option value="2K">2K</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>时长：<strong id="secondsValue">5</strong> 秒 <span class="hint">4 – 12 秒</span></label>
          <input type="range" id="videoSeconds" min="4" max="12" step="1" value="5" />
        </div>

        <div class="field">
          <label>画幅比例</label>
          <div class="ratio-row" id="ratioRow">
            <button class="ratio-btn active" type="button" data-ratio="16:9">16:9</button>
            <button class="ratio-btn" type="button" data-ratio="9:16">9:16</button>
            <button class="ratio-btn" type="button" data-ratio="1:1">1:1</button>
            <button class="ratio-btn" type="button" data-ratio="4:3">4:3</button>
            <button class="ratio-btn" type="button" data-ratio="3:4">3:4</button>
          </div>
        </div>

        <div class="field">
          <label>随机种子 (Seed) <span class="hint">留空则随机</span></label>
          <input type="number" id="videoSeed" placeholder="可选整数，如 42" />
        </div>

        <button class="btn primary" id="submitVideoBtn" type="button" style="padding:10px;font-size:13px;">
          🚀 加入免费视频生成队列
        </button>
      </div>

      <!-- AGNES IMAGE STUDIO TAB -->
      <div id="tabImage" class="hidden" style="display:flex;flex-direction:column;gap:11px;">
        <div class="mode-bar two">
          <button class="mode-btn active" data-img-mode="text" type="button">文生图</button>
          <button class="mode-btn" data-img-mode="edit" type="button">图生图 · 多图编辑</button>
        </div>

        <div class="field">
          <label>生图提示词 (Prompt) <span class="hint">出图可一键转视频首帧</span></label>
          <textarea id="imagePrompt" placeholder="描述你想生成的画面，或在图生图模式下输入风格转换/局部修改指令..."></textarea>
          <!-- DSH Model Prompt Optimizer -->
          <div class="opt-bar">
            <div class="opt-row">
              <select id="imageOptModel" title="选择 DSH 已接入模型" style="flex:1;"></select>
              <select id="imageOptStyle" style="width:94px;flex-shrink:0;">
                <option value="zh-cinematic">中文质感</option>
                <option value="en-pro">英文专业版</option>
                <option value="refine">原意微调</option>
              </select>
              <button class="btn sm primary" id="imageOptBtn" type="button" style="flex-shrink:0;">✨ 优化</button>
              <button class="btn sm hidden" id="imageOptUndoBtn" type="button" style="flex-shrink:0;">↩ 撤回</button>
            </div>
            <div class="opt-row" style="gap:8px;">
              <label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--text-2);cursor:pointer;flex-shrink:0;">
                <input type="checkbox" id="imageOptWeb" /> 🌐 联网查设定
              </label>
              <input type="text" id="imageOptWebQuery" class="hidden" placeholder="可选：指定角色/作品名（留空自动提取）" style="padding:3px 7px;font-size:11px;" />
            </div>
            <div class="opt-row hidden" id="imageWebSourcesRow" style="flex-wrap:wrap;gap:8px;font-size:11px;color:var(--text-2);">
              <label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" data-web-src="dsh" checked /> DSH搜索</label>
              <label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" data-web-src="moegirl" checked /> 萌娘百科</label>
              <label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" data-web-src="bing" checked /> Bing</label>
              <label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" data-web-src="wikipedia" checked /> 维基百科</label>
            </div>
            <div class="opt-meta">
              <span id="imageOptInfo">使用 DSH 已接入模型优化生图提示词</span>
            </div>
          </div>
          <div class="field" id="imageCharBarWrap">
            <label style="font-size:11px;">🎭 快捷带入角色 <button class="btn sm" id="imageManageCharBtn" type="button">+ 管理角色库</button></label>
            <div class="chips" id="imageCharChips"></div>
          </div>
          <div class="chips" id="imageChips">
            <button class="chip" type="button" data-add="电影级光影，超高清细节，8K 质感">电影质感</button>
            <button class="chip" type="button" data-add="新海诚风格动漫插画，通透光感">动漫插画</button>
            <button class="chip" type="button" data-add="商业产品棚拍，干净柔和布光">商业棚拍</button>
            <button class="chip" type="button" data-add="赛博朋克霓虹都市，雨夜反射">赛博朋克</button>
            <button class="chip" type="button" data-add="新中式国风美学，水墨留白">国风美学</button>
          </div>
        </div>

        <!-- Image-to-Image Reference List -->
        <div id="imgEditSection" class="hidden field">
          <label>参考原图 (最多 5 张) <span class="hint">支持风格迁移/局部编辑/多图融合</span></label>
          <div class="ref-list" id="imgEditRefsList"></div>
          <input type="file" id="imgEditRefInput" accept="image/*" multiple class="hidden" />
          <button class="btn sm" type="button" id="addImgEditRefBtn">+ 上传参考原图</button>
        </div>

        <div class="grid-2">
          <div class="field">
            <label>生图模型</label>
            <select id="imageModelSelect">
              <option value="agnes-image-2.5-flash">agnes-image-2.5-flash (免费)</option>
              <option value="agnes-image-2.1-flash">agnes-image-2.1-flash (免费)</option>
              <option value="__custom__">自定义模型...</option>
            </select>
            <input type="text" id="imageModelCustom" class="hidden" placeholder="输入生图模型 ID" />
          </div>
          <div class="field">
            <label>清晰度 / 尺寸</label>
            <select id="imageSize">
              <option value="2K">2K（推荐）</option>
              <option value="1K">1K（快速）</option>
              <option value="3K">3K</option>
              <option value="4K">4K</option>
              <option value="1024x1024">1024×1024</option>
              <option value="1024x576">1024×576</option>
              <option value="576x1024">576×1024</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>画幅比例</label>
          <div class="ratio-row four" id="imgRatioRow">
            <button class="ratio-btn active" type="button" data-img-ratio="16:9">16:9</button>
            <button class="ratio-btn" type="button" data-img-ratio="9:16">9:16</button>
            <button class="ratio-btn" type="button" data-img-ratio="1:1">1:1</button>
            <button class="ratio-btn" type="button" data-img-ratio="4:3">4:3</button>
            <button class="ratio-btn" type="button" data-img-ratio="3:4">3:4</button>
            <button class="ratio-btn" type="button" data-img-ratio="3:2">3:2</button>
            <button class="ratio-btn" type="button" data-img-ratio="2:3">2:3</button>
            <button class="ratio-btn" type="button" data-img-ratio="21:9">21:9</button>
          </div>
        </div>

        <div class="field">
          <label>一次生成张数</label>
          <select id="imageCount">
            <option value="1">1 张</option>
            <option value="2">2 张</option>
            <option value="4">4 张</option>
          </select>
        </div>

        <button class="btn primary" id="submitImageBtn" type="button" style="padding:10px;font-size:13px;">
          🎨 免费生成图片
        </button>
      </div>
    </aside>

    <!-- Right Column: Queue + Dual Gallery -->
    <section class="content-col">
      <div id="activeQueueBlock" class="hidden">
        <div class="section-head" style="margin-bottom:8px;">
          <h2>⏳ 进行中队列 (<span id="activeQueueCount">0</span>)</h2>
        </div>
        <div class="queue-list" id="activeQueueList"></div>
      </div>

      <div class="section-head">
        <div class="gallery-tabs">
          <button class="gallery-tab active" data-gallery="video" type="button">🎞 视频画廊 (<span id="videoGalleryCount">0</span>)</button>
          <button class="gallery-tab" data-gallery="image" type="button">🖼 图片画廊 (<span id="imageGalleryCount">0</span>)</button>
        </div>
        <div class="filter-bar">
          <select id="statusFilter" style="width:auto;padding:5px 8px;font-size:12px;">
            <option value="all">全部状态</option>
            <option value="succeeded">仅已完成</option>
            <option value="favorite">仅收藏</option>
            <option value="failed">仅失败</option>
          </select>
          <input type="text" id="searchInput" placeholder="搜索提示词..." />
        </div>
      </div>

      <div class="gallery-grid" id="videoGalleryGrid"></div>
      <div class="gallery-grid hidden" id="imageGalleryGrid"></div>
    </section>
  </main>

  <!-- Backdrop -->
  <div class="backdrop" id="drawerBackdrop"></div>

  <!-- Settings Drawer -->
  <div class="drawer" id="settingsDrawer">
    <div class="section-head">
      <h2>⚙ 节点、Key 池与优化模型设置</h2>
      <button class="btn sm" id="closeSettingsBtn" type="button">关闭</button>
    </div>

    <div class="field">
      <label>Agnes API 节点区域</label>
      <select id="setRegion">
        <option value="cn">中国大陆站（推荐，免代理）：apihub.agnes-ai.cn/v1</option>
        <option value="global">国际站：apihub.agnes-ai.com/v1</option>
        <option value="custom">自定义兼容端点</option>
      </select>
    </div>

    <div class="field hidden" id="customUrlField">
      <label>自定义 Base URL</label>
      <input type="text" id="setCustomBaseUrl" placeholder="https://apihub.agnes-ai.cn/v1" />
    </div>

    <div class="field">
      <label>免费 Agnes API Key 池 <span class="hint">可填多个，429 自动轮切</span></label>
      <div style="display:flex;gap:6px;">
        <input type="text" id="newKeyLabel" placeholder="备注名(可选)" style="width:110px;flex-shrink:0;" />
        <input type="password" id="newKeyValue" placeholder="粘贴 sk-..." />
        <button class="btn primary sm" id="addKeyBtn" type="button" style="flex-shrink:0;">添加</button>
      </div>
      <div id="keyList" style="display:flex;flex-direction:column;gap:6px;margin-top:6px;"></div>
      <div class="hint" id="envKeyHint" style="margin-top:4px;"></div>
      <div style="margin-top:4px;">
        <button class="btn sm" id="testConnBtn" type="button">🔍 测试当前节点连通性</button>
        <span class="hint" id="testConnResult" style="margin-left:6px;"></span>
      </div>
    </div>

    <div class="field">
      <label>默认提示词优化模型（来自 DSH） <button class="btn sm" id="refreshModelsBtn" type="button">↻ 刷新模型</button></label>
      <select id="setOptModel"></select>
      <span class="hint" id="dshModelStatusHint"></span>
    </div>

    <div class="field">
      <label>联网查设定启用的搜索源 <span class="hint">可自由勾选任意组合</span></label>
      <div style="display:flex;flex-wrap:wrap;gap:10px;padding:7px 9px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-card);font-size:12px;">
        <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" data-web-src="dsh" checked /> DSH 原生搜索</label>
        <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" data-web-src="moegirl" checked /> 萌娘百科</label>
        <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" data-web-src="bing" checked /> Bing</label>
        <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" data-web-src="wikipedia" checked /> 维基百科</label>
      </div>
    </div>

    <div class="field">
      <label>本地 MP4 / 图片保存目录</label>
      <input type="text" id="setOutputDir" />
    </div>

    <div class="grid-2">
      <div class="field">
        <label>RPM 提交间隔 (秒)</label>
        <input type="number" id="setRpmSec" min="0" max="120" value="6" />
      </div>
      <div class="field">
        <label>轮询间隔 (秒)</label>
        <input type="number" id="setPollSec" min="1" max="30" value="4" />
      </div>
    </div>

    <div class="field">
      <label>队列满载自动抢位重试次数 <span class="hint">应对免费通道 video queue is full</span></label>
      <input type="number" id="setQueueFullRetries" min="1" max="60" value="20" />
    </div>

    <button class="btn primary" id="saveSettingsBtn" type="button" style="padding:9px;">保存设置</button>
  </div>

  <!-- Character Library Drawer -->
  <div class="drawer" id="charDrawer">
    <div class="section-head">
      <h2>🎭 本地角色库</h2>
      <button class="btn sm" id="closeCharBtn" type="button">关闭</button>
    </div>
    <div class="hint" style="background:var(--bg-card);padding:8px 10px;border-radius:var(--radius-sm);border:1px solid var(--border);">
      把常用角色的 1–3 张清晰立绘和外貌词存一次，在生图/生视频表单点一下角色标签即可自动带入立绘参考图与特征词，大幅提高角色一致性。
    </div>

    <div class="grid-2">
      <div class="field">
        <label>角色名称 <span class="hint">必填</span></label>
        <input type="text" id="charNameInput" placeholder="如：薇斯纳" />
      </div>
      <div class="field">
        <label>作品 / 备注 <span class="hint">可选</span></label>
        <input type="text" id="charNotesInput" placeholder="如：出处作品名，便于联网检索" />
      </div>
    </div>

    <div class="field">
      <label>
        外貌特征词
        <button class="btn sm primary" id="charAutoLookupBtn" type="button">🌐 联网自动填外貌</button>
      </label>
      <textarea id="charAppearanceInput" placeholder="例如：银白色长发，浅紫瞳孔，白色蕾丝长裙，精致动漫脸…（也可点右上角自动联网生成）" style="min-height:70px;"></textarea>
    </div>

    <div class="field">
      <label>角色参考立绘 (最多 3 张)</label>
      <div class="ref-list" id="charRefsList"></div>
      <input type="file" id="charRefInput" accept="image/*" multiple class="hidden" />
      <button class="btn sm" id="addCharRefBtn" type="button">+ 上传角色立绘</button>
    </div>

    <div style="display:flex;gap:8px;">
      <button class="btn primary" id="saveCharBtn" type="button" style="flex:1;padding:8px;">💾 保存角色</button>
      <button class="btn" id="resetCharFormBtn" type="button">清空</button>
    </div>

    <div class="field">
      <label>已保存角色 (<span id="charDrawerCount">0</span>)</label>
      <div id="charList" style="display:flex;flex-direction:column;gap:8px;"></div>
    </div>
  </div>

  <!-- Token Usage Drawer -->
  <div class="drawer" id="usageDrawer">
    <div class="section-head">
      <h2>🪙 DSH 提示词优化 Token 用量</h2>
      <button class="btn sm" id="closeUsageBtn" type="button">关闭</button>
    </div>
    <div class="hint" style="background:var(--bg-card);padding:8px 10px;border-radius:var(--radius-sm);border:1px solid var(--border);">
      说明：本插件不注册任何对话工具，平时在 DSH 聊天严格 <strong>0 Token</strong>。下方仅统计你在面板手动点击「✨ 优化」调用 DSH 模型产生的真实/估算 Token 用量。
    </div>
    <div class="stat-grid">
      <div class="stat-card"><div class="k">累计优化次数</div><div class="v" id="statCalls">0</div></div>
      <div class="stat-card"><div class="k">总计 Tokens</div><div class="v" id="statTotal">0</div></div>
      <div class="stat-card"><div class="k">输入 Tokens</div><div class="v" id="statIn">0</div></div>
      <div class="stat-card"><div class="k">输出 Tokens</div><div class="v" id="statOut">0</div></div>
    </div>
    <div class="field">
      <label>按模型统计</label>
      <div id="usageByModelList" style="display:flex;flex-direction:column;gap:6px;"></div>
    </div>
    <div class="field">
      <label>最近优化记录 <button class="btn sm danger" id="resetUsageBtn" type="button">清空记录</button></label>
      <div id="usageRecentList" style="display:flex;flex-direction:column;gap:6px;"></div>
    </div>
  </div>

  <!-- Video Lightbox -->
  <div class="backdrop" id="lightboxBackdrop">
    <div class="lightbox-box">
      <video id="lightboxVideo" controls autoplay playsinline></video>
      <div class="lightbox-foot">
        <div id="lightboxPrompt" style="font-size:13px;font-weight:500;"></div>
        <div id="lightboxMeta" style="font-size:11px;color:var(--text-3);"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn sm primary" id="lbRegenBtn" type="button">🔁 同参重拍</button>
          <button class="btn sm" id="lbTailBtn" type="button">🎞 提取尾帧续拍</button>
          <button class="btn sm" id="lbFolderBtn" type="button">📂 打开所在目录</button>
          <button class="btn sm" id="lbCopyPathBtn" type="button">📋 复制路径</button>
          <button class="btn sm" id="lbCloseBtn" type="button" style="margin-left:auto;">关闭</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Image Lightbox -->
  <div class="backdrop" id="imgLightboxBackdrop">
    <div class="lightbox-box">
      <img id="imgLightboxImg" alt="预览" />
      <div class="lightbox-foot">
        <div id="imgLightboxPrompt" style="font-size:13px;font-weight:500;"></div>
        <div id="imgLightboxMeta" style="font-size:11px;color:var(--text-3);"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn sm primary" id="ilbToFirstBtn" type="button">🎬 设为视频首帧</button>
          <button class="btn sm" id="ilbToLastBtn" type="button">设为视频尾帧</button>
          <button class="btn sm" id="ilbToEditBtn" type="button">🎨 图生图再编辑</button>
          <button class="btn sm" id="ilbFolderBtn" type="button">📂 打开目录</button>
          <button class="btn sm" id="ilbCopyPathBtn" type="button">📋 复制路径</button>
          <button class="btn sm" id="ilbCloseBtn" type="button" style="margin-left:auto;">关闭</button>
        </div>
      </div>
    </div>
  </div>

  <div class="toast" id="toast"></div>

<script>
(function () {
  var state = {
    settings: null,
    tasks: [],
    images: [],
    imageJobs: [],
    characters: [],
    llm: { available: false, defaultModel: null, models: [] },
    usage: { totalCalls: 0, totalInputTokens: 0, totalOutputTokens: 0, totalTokens: 0, byModel: [], recent: [] },
    mode: 'text',
    ratio: '16:9',
    imgMode: 'text',
    imgRatio: '16:9',
    activeGallery: 'video',
    firstFrame: '',
    lastFrame: '',
    refImages: [],
    refAudios: [],
    imgEditRefs: [],
    editingCharId: null,
    charDraftRefs: [],
    prevVideoPrompt: null,
    prevImagePrompt: null,
    lightboxTaskId: null,
    lightboxImageId: null
  };

  function apiUrl(p) {
    var base = location.pathname.replace(/\\/index\\.html$/, '').replace(/\\/+$/, '');
    return base + p;
  }

  function $(id) { return document.getElementById(id); }

  function showToast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 2800);
  }

  function fmtBytes(n) {
    if (!n) return '';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString('en-US');
  }

  function fmtTime(ts) {
    var d = new Date(ts);
    return String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function filePreviewUrl(localPath) {
    return apiUrl('/api/media/file?path=' + encodeURIComponent(localPath));
  }

  async function apiFetch(path, opts) {
    var res = await fetch(apiUrl(path), opts);
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || data.message || ('HTTP ' + res.status));
    return data;
  }

  // Theme sync with DSH host
  (function () {
    var t = new URLSearchParams(location.search).get('theme');
    if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
  })();
  window.addEventListener('message', function (ev) {
    if (!ev.data || ev.data.type !== 'dsh-agnes-video-studio:theme') return;
    if (ev.data.theme === 'dark' || ev.data.theme === 'light') {
      document.documentElement.setAttribute('data-theme', ev.data.theme);
    }
    if (ev.data.tokens && typeof ev.data.tokens === 'object') {
      Object.keys(ev.data.tokens).forEach(function (k) {
        document.documentElement.style.setProperty(k, ev.data.tokens[k]);
      });
    }
  });

  // Left studio tabs & right gallery switcher
  function switchStudioTab(target) {
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === target);
    });
    $('tabVideo').classList.toggle('hidden', target !== 'video');
    $('tabImage').classList.toggle('hidden', target !== 'image');
    switchGallery(target);
  }
  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () { switchStudioTab(btn.getAttribute('data-tab')); });
  });

  function switchGallery(which) {
    state.activeGallery = which;
    document.querySelectorAll('.gallery-tab').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-gallery') === which);
    });
    $('videoGalleryGrid').classList.toggle('hidden', which !== 'video');
    $('imageGalleryGrid').classList.toggle('hidden', which !== 'image');
    // Adjust filter dropdown options subtly
    var sf = $('statusFilter');
    sf.querySelector('option[value="succeeded"]').disabled = which === 'image';
    sf.querySelector('option[value="failed"]').disabled = which === 'image';
    if (which === 'image' && (sf.value === 'succeeded' || sf.value === 'failed')) sf.value = 'all';
    if (which === 'video') renderTasks(); else renderImages();
  }
  document.querySelectorAll('.gallery-tab').forEach(function (b) {
    b.addEventListener('click', function () { switchGallery(b.getAttribute('data-gallery')); });
  });

  // Video modes
  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll('[data-mode]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-mode') === mode);
    });
    $('keyframeSection').classList.toggle('hidden', mode !== 'keyframe');
    $('referenceSection').classList.toggle('hidden', mode !== 'reference');
  }
  document.querySelectorAll('[data-mode]').forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });

  // Image modes
  function setImgMode(mode) {
    state.imgMode = mode;
    document.querySelectorAll('[data-img-mode]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-img-mode') === mode);
    });
    $('imgEditSection').classList.toggle('hidden', mode !== 'edit');
  }
  document.querySelectorAll('[data-img-mode]').forEach(function (b) {
    b.addEventListener('click', function () { setImgMode(b.getAttribute('data-img-mode')); });
  });

  // Prompt chips
  $('promptChips').addEventListener('click', function (ev) {
    var btn = ev.target.closest('.chip');
    if (!btn) return;
    var ta = $('videoPrompt');
    var add = btn.getAttribute('data-add');
    ta.value = ta.value.trim() ? (ta.value.trim().replace(/[，,。.]$/, '') + '，' + add) : add;
    ta.focus();
  });
  $('imageChips').addEventListener('click', function (ev) {
    var btn = ev.target.closest('.chip');
    if (!btn) return;
    var ta = $('imagePrompt');
    var add = btn.getAttribute('data-add');
    ta.value = ta.value.trim() ? (ta.value.trim().replace(/[，,。.]$/, '') + '，' + add) : add;
    ta.focus();
  });

  // Model & Flash 720P guard
  function syncModelConstraints() {
    var sel = $('videoModelSelect').value;
    var customInput = $('videoModelCustom');
    customInput.classList.toggle('hidden', sel !== '__custom__');
    var modelName = sel === '__custom__' ? customInput.value.trim() : sel;
    var isFlash = /flash/i.test(modelName);
    var sizeSel = $('videoSizeSelect');
    if (isFlash) {
      sizeSel.value = '720P';
      sizeSel.disabled = true;
      $('sizeHint').textContent = 'Flash 锁定 720P';
    } else {
      sizeSel.disabled = false;
      $('sizeHint').textContent = '可选分辨率';
    }
  }
  $('videoModelSelect').addEventListener('change', syncModelConstraints);
  $('videoModelCustom').addEventListener('input', syncModelConstraints);
  syncModelConstraints();

  $('imageModelSelect').addEventListener('change', function () {
    $('imageModelCustom').classList.toggle('hidden', $('imageModelSelect').value !== '__custom__');
  });

  // Seconds slider & Ratios
  $('videoSeconds').addEventListener('input', function (ev) {
    $('secondsValue').textContent = ev.target.value;
  });
  function setRatio(r) {
    state.ratio = r;
    document.querySelectorAll('[data-ratio]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-ratio') === r);
    });
  }
  $('ratioRow').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ratio]');
    if (b) setRatio(b.getAttribute('data-ratio'));
  });
  function setImgRatio(r) {
    state.imgRatio = r;
    document.querySelectorAll('[data-img-ratio]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-img-ratio') === r);
    });
  }
  $('imgRatioRow').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-img-ratio]');
    if (b) setImgRatio(b.getAttribute('data-img-ratio'));
  });

  // DSH Connected Models selector rendering
  function populateModelSelect(selectEl, savedVal) {
    selectEl.innerHTML = '';
    var defOpt = document.createElement('option');
    defOpt.value = '';
    var dm = state.llm && state.llm.defaultModel;
    defOpt.textContent = dm ? ('跟随 DSH 默认 (' + dm.provider + ' / ' + dm.model + ')') : '跟随 DSH 默认模型';
    selectEl.appendChild(defOpt);

    (state.llm.models || []).forEach(function (m) {
      var opt = document.createElement('option');
      opt.value = m.provider + '::' + m.model;
      opt.textContent = m.label ? (m.provider + ' / ' + m.label) : (m.provider + ' / ' + m.model);
      selectEl.appendChild(opt);
    });

    if (savedVal) {
      var exists = Array.from(selectEl.options).some(function (o) { return o.value === savedVal; });
      if (!exists) {
        var extra = document.createElement('option');
        extra.value = savedVal;
        extra.textContent = savedVal.replace('::', ' / ');
        selectEl.appendChild(extra);
      }
      selectEl.value = savedVal;
    }
  }

  function renderLlmSelectors() {
    var savedVal = (state.settings && state.settings.optimizerProvider && state.settings.optimizerModel)
      ? (state.settings.optimizerProvider + '::' + state.settings.optimizerModel)
      : '';
    populateModelSelect($('videoOptModel'), savedVal);
    populateModelSelect($('imageOptModel'), savedVal);
    populateModelSelect($('setOptModel'), savedVal);

    var hint = $('dshModelStatusHint');
    if (state.llm && state.llm.available) {
      hint.textContent =
        '✓ 已连接 DSH 模型服务（' + (state.llm.models || []).length + ' 个模型）' +
        (state.llm.dshSearchAvailable ? ' · ✓ 已连接 DSH 原生搜索（联网查设定与百科并行合并）' : ' · 联网查设定走内置免 Key 多源并行检索');
    } else {
      hint.textContent = '未检测到 DSH 模型服务（请在 DSH 客户端内打开本插件并配置至少一个模型）';
    }
  }

  function parseModelVal(v) {
    if (!v || v.indexOf('::') < 0) return { provider: undefined, model: undefined };
    var parts = v.split('::');
    return { provider: parts[0], model: parts.slice(1).join('::') };
  }

  function getEnabledWebSources() {
    if (state.settings && Array.isArray(state.settings.webSearchSources)) {
      return state.settings.webSearchSources.slice();
    }
    return ['dsh', 'moegirl', 'bing', 'wikipedia'];
  }

  function syncWebSourceCheckboxes(sources) {
    var set = {};
    (sources || []).forEach(function (id) { set[id] = true; });
    document.querySelectorAll('input[data-web-src]').forEach(function (cb) {
      cb.checked = Boolean(set[cb.getAttribute('data-web-src')]);
    });
  }

  document.querySelectorAll('input[data-web-src]').forEach(function (cb) {
    cb.addEventListener('change', async function () {
      var id = cb.getAttribute('data-web-src');
      var cur = getEnabledWebSources();
      if (cb.checked) {
        if (cur.indexOf(id) < 0) cur.push(id);
      } else {
        cur = cur.filter(function (x) { return x !== id; });
      }
      syncWebSourceCheckboxes(cur);
      if (state.settings) state.settings.webSearchSources = cur;
      try {
        var res = await apiFetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ webSearchSources: cur })
        });
        state.settings = res.settings;
        syncWebSourceCheckboxes(res.settings.webSearchSources);
      } catch (e) { showToast(e.message); }
    });
  });

  $('videoOptWeb').addEventListener('change', function () {
    var on = $('videoOptWeb').checked;
    $('videoOptWebQuery').classList.toggle('hidden', !on);
    $('videoWebSourcesRow').classList.toggle('hidden', !on);
  });
  $('imageOptWeb').addEventListener('change', function () {
    var on = $('imageOptWeb').checked;
    $('imageOptWebQuery').classList.toggle('hidden', !on);
    $('imageWebSourcesRow').classList.toggle('hidden', !on);
  });

  async function runPromptOptimization(target) {
    var isVideo = target === 'video';
    var ta = $(isVideo ? 'videoPrompt' : 'imagePrompt');
    var rawPrompt = ta.value.trim();
    if (!rawPrompt) { showToast('请先输入一段原始提示词'); return; }

    var btn = $(isVideo ? 'videoOptBtn' : 'imageOptBtn');
    var undoBtn = $(isVideo ? 'videoOptUndoBtn' : 'imageOptUndoBtn');
    var infoEl = $(isVideo ? 'videoOptInfo' : 'imageOptInfo');
    var chosen = parseModelVal($(isVideo ? 'videoOptModel' : 'imageOptModel').value);
    var style = $(isVideo ? 'videoOptStyle' : 'imageOptStyle').value;
    var webSearch = $(isVideo ? 'videoOptWeb' : 'imageOptWeb').checked;
    var webQuery = $(isVideo ? 'videoOptWebQuery' : 'imageOptWebQuery').value.trim();
    var webSources = getEnabledWebSources();
    if (webSearch && webSources.length === 0) {
      showToast('请至少勾选一个联网搜索源');
      return;
    }

    btn.disabled = true;
    btn.textContent = webSearch ? '联网优化中…' : '优化中…';
    try {
      var res = await apiFetch('/api/llm/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: target,
          prompt: rawPrompt,
          mode: isVideo ? state.mode : state.imgMode,
          aspectRatio: isVideo ? state.ratio : state.imgRatio,
          seconds: isVideo ? (Number($('videoSeconds').value) || 5) : undefined,
          style: style,
          provider: chosen.provider,
          model: chosen.model,
          webSearch: webSearch,
          webQuery: webQuery || undefined,
          webSources: webSearch ? webSources : undefined
        })
      });
      if (isVideo) state.prevVideoPrompt = rawPrompt;
      else state.prevImagePrompt = rawPrompt;
      ta.value = res.optimizedPrompt;
      undoBtn.classList.remove('hidden');

      if (res.usage) {
        state.usage = res.usage;
        renderUsage();
      }
      if (res.lastUsage) {
        var u = res.lastUsage;
        var webPart = '';
        if (webSearch) {
          var refs = res.webReferences || [];
          var sources = Array.from(new Set(refs.map(function (r) { return r.source; }))).join('/');
          webPart = refs.length
            ? ('🌐 ' + (sources || '联网') + ' 查「' + (res.webQueryUsed || '') + '」(' + refs.length + '条) · ')
            : ('🌐 未搜到「' + (res.webQueryUsed || '') + '」公开设定（建议在角色库传立绘）· ');
        }
        infoEl.textContent = '✓ ' + webPart + u.model + ' · 输入 ' + u.inputTokens + ' + 输出 ' + u.outputTokens + ' = ' + u.totalTokens + ' tokens' + (u.estimated ? ' (估算)' : '');
      }
      showToast(webSearch ? '联网查设定并优化完成' : '提示词优化完成');
    } catch (e) {
      showToast(e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ 优化';
    }
  }

  $('videoOptBtn').addEventListener('click', function () { void runPromptOptimization('video'); });
  $('imageOptBtn').addEventListener('click', function () { void runPromptOptimization('image'); });
  $('videoOptUndoBtn').addEventListener('click', function () {
    if (state.prevVideoPrompt !== null) {
      $('videoPrompt').value = state.prevVideoPrompt;
      state.prevVideoPrompt = null;
      $('videoOptUndoBtn').classList.add('hidden');
      showToast('已撤回原提示词');
    }
  });
  $('imageOptUndoBtn').addEventListener('click', function () {
    if (state.prevImagePrompt !== null) {
      $('imagePrompt').value = state.prevImagePrompt;
      state.prevImagePrompt = null;
      $('imageOptUndoBtn').classList.add('hidden');
      showToast('已撤回原提示词');
    }
  });

  // Upload helpers
  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('读取文件失败')); };
      reader.readAsDataURL(file);
    });
  }
  async function uploadLocalFile(file, kind) {
    var dataUri = await readFileAsDataUrl(file);
    return apiFetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUri: dataUri, kind: kind, name: file.name })
    });
  }

  function renderKeyframePreviews() {
    if (state.firstFrame) {
      $('firstFramePreview').src = filePreviewUrl(state.firstFrame);
      $('firstFramePreview').classList.remove('hidden');
      $('firstFrameLabel').classList.add('hidden');
      $('clearFirstFrameBtn').classList.remove('hidden');
    } else {
      $('firstFramePreview').classList.add('hidden');
      $('firstFrameLabel').classList.remove('hidden');
      $('clearFirstFrameBtn').classList.add('hidden');
    }
    if (state.lastFrame) {
      $('lastFramePreview').src = filePreviewUrl(state.lastFrame);
      $('lastFramePreview').classList.remove('hidden');
      $('lastFrameLabel').classList.add('hidden');
      $('clearLastFrameBtn').classList.remove('hidden');
    } else {
      $('lastFramePreview').classList.add('hidden');
      $('lastFrameLabel').classList.remove('hidden');
      $('clearLastFrameBtn').classList.add('hidden');
    }
  }
  $('pickFirstFrameBtn').addEventListener('click', function () { $('firstFrameInput').click(); });
  $('pickLastFrameBtn').addEventListener('click', function () { $('lastFrameInput').click(); });
  $('clearFirstFrameBtn').addEventListener('click', function () { state.firstFrame = ''; renderKeyframePreviews(); });
  $('clearLastFrameBtn').addEventListener('click', function () { state.lastFrame = ''; renderKeyframePreviews(); });
  $('firstFrameInput').addEventListener('change', async function (ev) {
    var f = ev.target.files && ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    try { state.firstFrame = (await uploadLocalFile(f, 'image')).localFilePath; renderKeyframePreviews(); }
    catch (e) { showToast(e.message); }
  });
  $('lastFrameInput').addEventListener('change', async function (ev) {
    var f = ev.target.files && ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    try { state.lastFrame = (await uploadLocalFile(f, 'image')).localFilePath; renderKeyframePreviews(); }
    catch (e) { showToast(e.message); }
  });

  function renderRefLists() {
    var imgBox = $('refImagesList');
    imgBox.innerHTML = '';
    state.refImages.forEach(function (item, i) {
      var row = document.createElement('div');
      row.className = 'ref-item';
      row.innerHTML =
        '<img src="' + filePreviewUrl(item.path) + '" alt="" />' +
        '<div class="ref-meta"><div class="tag">&lt;Picture ' + (i + 1) + '&gt;</div><div class="name"></div></div>' +
        '<button class="btn sm danger" type="button">移除</button>';
      row.querySelector('.name').textContent = item.name;
      row.querySelector('button').addEventListener('click', function () { state.refImages.splice(i, 1); renderRefLists(); });
      imgBox.appendChild(row);
    });

    var audBox = $('refAudiosList');
    audBox.innerHTML = '';
    state.refAudios.forEach(function (item, i) {
      var row = document.createElement('div');
      row.className = 'ref-item';
      row.innerHTML =
        '<div style="width:38px;height:38px;display:flex;align-items:center;justify-content:center;background:var(--bg-elev);border-radius:4px;">🎵</div>' +
        '<div class="ref-meta"><div class="tag">&lt;Audio ' + (i + 1) + '&gt;</div><div class="name"></div></div>' +
        '<button class="btn sm danger" type="button">移除</button>';
      row.querySelector('.name').textContent = item.name;
      row.querySelector('button').addEventListener('click', function () { state.refAudios.splice(i, 1); renderRefLists(); });
      audBox.appendChild(row);
    });
  }
  function renderImgEditRefs() {
    var box = $('imgEditRefsList');
    box.innerHTML = '';
    state.imgEditRefs.forEach(function (item, i) {
      var row = document.createElement('div');
      row.className = 'ref-item';
      row.innerHTML =
        '<img src="' + filePreviewUrl(item.path) + '" alt="" />' +
        '<div class="ref-meta"><div class="tag">参考图 ' + (i + 1) + '</div><div class="name"></div></div>' +
        '<button class="btn sm danger" type="button">移除</button>';
      row.querySelector('.name').textContent = item.name;
      row.querySelector('button').addEventListener('click', function () { state.imgEditRefs.splice(i, 1); renderImgEditRefs(); });
      box.appendChild(row);
    });
  }

  $('addRefImageBtn').addEventListener('click', function () {
    if (state.refImages.length >= 5) { showToast('参考图最多 5 张'); return; }
    $('refImageInput').click();
  });
  $('addRefAudioBtn').addEventListener('click', function () {
    if (state.refAudios.length >= 3) { showToast('参考音频最多 3 段'); return; }
    $('refAudioInput').click();
  });
  $('addImgEditRefBtn').addEventListener('click', function () {
    if (state.imgEditRefs.length >= 5) { showToast('图生图参考最多 5 张'); return; }
    $('imgEditRefInput').click();
  });
  $('refImageInput').addEventListener('change', async function (ev) {
    var files = Array.from(ev.target.files || []); ev.target.value = '';
    for (var i = 0; i < files.length; i++) {
      if (state.refImages.length >= 5) break;
      try { state.refImages.push({ path: (await uploadLocalFile(files[i], 'image')).localFilePath, name: files[i].name }); }
      catch (e) { showToast(e.message); }
    }
    renderRefLists();
  });
  $('refAudioInput').addEventListener('change', async function (ev) {
    var files = Array.from(ev.target.files || []); ev.target.value = '';
    for (var i = 0; i < files.length; i++) {
      if (state.refAudios.length >= 3) break;
      try { state.refAudios.push({ path: (await uploadLocalFile(files[i], 'audio')).localFilePath, name: files[i].name }); }
      catch (e) { showToast(e.message); }
    }
    renderRefLists();
  });
  $('imgEditRefInput').addEventListener('change', async function (ev) {
    var files = Array.from(ev.target.files || []); ev.target.value = '';
    for (var i = 0; i < files.length; i++) {
      if (state.imgEditRefs.length >= 5) break;
      try { state.imgEditRefs.push({ path: (await uploadLocalFile(files[i], 'image')).localFilePath, name: files[i].name }); }
      catch (e) { showToast(e.message); }
    }
    renderImgEditRefs();
  });

  // Submit video task
  $('submitVideoBtn').addEventListener('click', async function () {
    var prompt = $('videoPrompt').value.trim();
    if (!prompt) { showToast('请先输入视频提示词'); return; }
    var sel = $('videoModelSelect').value;
    var model = sel === '__custom__' ? $('videoModelCustom').value.trim() : sel;
    var seedRaw = $('videoSeed').value.trim();
    var body = {
      mode: state.mode,
      prompt: prompt,
      model: model || 'agnes-video-2.5-flash',
      seconds: Number($('videoSeconds').value) || 5,
      size: $('videoSizeSelect').value,
      aspectRatio: state.ratio,
      seed: seedRaw !== '' ? Number(seedRaw) : undefined,
      firstFrame: state.mode === 'keyframe' ? state.firstFrame : undefined,
      lastFrame: state.mode === 'keyframe' ? state.lastFrame : undefined,
      referenceImages: state.mode === 'reference' ? state.refImages.map(function (x) { return x.path; }) : undefined,
      referenceAudios: state.mode === 'reference' ? state.refAudios.map(function (x) { return x.path; }) : undefined
    };

    var btn = $('submitVideoBtn');
    btn.disabled = true;
    try {
      var res = await apiFetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      upsertTaskLocal(res.task);
      renderTasks();
      showToast('已加入免费视频生成队列');
    } catch (e) {
      showToast(e.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Submit Agnes image generation via async progress queue
  $('submitImageBtn').addEventListener('click', async function () {
    var prompt = $('imagePrompt').value.trim();
    if (!prompt) { showToast('请先输入生图提示词'); return; }
    if (state.imgMode === 'edit' && state.imgEditRefs.length === 0) {
      showToast('图生图模式请至少上传 1 张参考原图');
      return;
    }
    var sel = $('imageModelSelect').value;
    var model = sel === '__custom__' ? $('imageModelCustom').value.trim() : sel;
    var btn = $('submitImageBtn');
    btn.disabled = true;
    try {
      var res = await apiFetch('/api/image-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: state.imgMode,
          prompt: prompt,
          model: model || 'agnes-image-2.5-flash',
          size: $('imageSize').value,
          aspectRatio: state.imgRatio,
          count: Number($('imageCount').value) || 1,
          referenceImages: state.imgMode === 'edit' ? state.imgEditRefs.map(function (x) { return x.path; }) : undefined
        })
      });
      if (res.job) {
        upsertImageJobLocal(res.job);
        renderActiveQueue();
      }
      switchGallery('image');
      showToast('已加入生图队列，可在上方查看实时进度');
    } catch (e) {
      showToast(e.message);
    } finally {
      btn.disabled = false;
    }
  });

  function sendImageToVideo(img, slot) {
    if (slot === 'first') {
      state.firstFrame = img.localFilePath;
      setMode('keyframe');
      renderKeyframePreviews();
      switchStudioTab('video');
      showToast('已设为视频首帧');
    } else if (slot === 'last') {
      state.lastFrame = img.localFilePath;
      setMode('keyframe');
      renderKeyframePreviews();
      switchStudioTab('video');
      showToast('已设为视频尾帧');
    } else if (slot === 'ref') {
      if (state.refImages.length >= 5) { showToast('视频参考图最多 5 张'); return; }
      state.refImages.push({ path: img.localFilePath, name: img.localFileName });
      setMode('reference');
      renderRefLists();
      switchStudioTab('video');
      showToast('已加入视频参考图');
    }
  }

  function sendImageToEdit(img) {
    if (state.imgEditRefs.length >= 5) { showToast('图生图参考最多 5 张'); return; }
    state.imgEditRefs.push({ path: img.localFilePath, name: img.localFileName });
    setImgMode('edit');
    renderImgEditRefs();
    switchStudioTab('image');
    showToast('已加入图生图参考原图');
  }

  function refillImageForm(img) {
    $('imagePrompt').value = img.prompt || '';
    setImgMode(img.mode === 'edit' ? 'edit' : 'text');
    if (img.aspectRatio) setImgRatio(img.aspectRatio);
    var opts = Array.from($('imageModelSelect').options).map(function (o) { return o.value; });
    if (opts.indexOf(img.model) >= 0) {
      $('imageModelSelect').value = img.model;
      $('imageModelCustom').classList.add('hidden');
    } else if (img.model && img.model !== 'ffmpeg-tail-frame') {
      $('imageModelSelect').value = '__custom__';
      $('imageModelCustom').value = img.model;
      $('imageModelCustom').classList.remove('hidden');
    }
    var sizeOpts = Array.from($('imageSize').options).map(function (o) { return o.value; });
    if (sizeOpts.indexOf(img.size) >= 0) $('imageSize').value = img.size;
    state.imgEditRefs = (img.referenceImages || []).map(function (p, idx) { return { path: p, name: '参考图 ' + (idx + 1) }; });
    renderImgEditRefs();
    switchStudioTab('image');
    showToast('已回填该图片参数');
  }

  function renderImages() {
    var filter = $('statusFilter').value;
    var keyword = $('searchInput').value.trim().toLowerCase();
    var list = state.images.filter(function (img) {
      if (filter === 'favorite' && !img.favorite) return false;
      if (keyword && (img.prompt || '').toLowerCase().indexOf(keyword) < 0) return false;
      return true;
    });

    $('imageGalleryCount').textContent = String(state.images.length);
    var grid = $('imageGalleryGrid');
    grid.innerHTML = '';
    if (!list.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">暂无图片作品。<br/>切换到左侧「🖼 生成图片」输入提示词即可调用 Agnes 免费生图！</div>';
      return;
    }

    list.forEach(function (img) {
      var card = document.createElement('div');
      card.className = 'media-card';
      var modeLabel = img.model === 'ffmpeg-tail-frame' ? '尾帧' : (img.mode === 'edit' ? '图生图' : '文生图');
      card.innerHTML =
        '<div class="media-thumb">' +
          '<img src="' + apiUrl('/api/media/image/' + encodeURIComponent(img.id)) + '" alt="" loading="lazy" />' +
          '<div class="media-badges">' +
            '<span class="vbadge">' + modeLabel + '</span>' +
            '<span class="vbadge ok">' + (img.size || '') + (img.aspectRatio ? (' · ' + img.aspectRatio) : '') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="media-body">' +
          '<div class="media-prompt"></div>' +
          '<div class="media-sub"><span>' + fmtTime(img.createdAt) + '</span><span>' + fmtBytes(img.fileSizeBytes) + '</span></div>' +
          '<div class="media-actions"></div>' +
        '</div>';
      card.querySelector('.media-prompt').textContent = img.prompt;
      card.querySelector('.media-thumb').addEventListener('click', function () { openImageLightbox(img); });

      var acts = card.querySelector('.media-actions');
      function addBtn(text, cls, fn) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn sm ' + (cls || '');
        b.textContent = text;
        b.addEventListener('click', fn);
        acts.appendChild(b);
      }
      addBtn('转首帧', 'primary', function () { sendImageToVideo(img, 'first'); });
      addBtn('转尾帧', '', function () { sendImageToVideo(img, 'last'); });
      addBtn('再编辑', '', function () { sendImageToEdit(img); });
      addBtn('重画', '', function () { refillImageForm(img); });
      addBtn('目录', '', async function () {
        try { await apiFetch('/api/images/' + encodeURIComponent(img.id) + '/open-folder', { method: 'POST' }); }
        catch (e) { showToast(e.message); }
      });
      addBtn(img.favorite ? '★' : '☆', '', async function () {
        try {
          var res = await apiFetch('/api/images/' + encodeURIComponent(img.id) + '/favorite', { method: 'POST' });
          upsertImageLocal(res.image);
          renderImages();
        } catch (e) { showToast(e.message); }
      });
      addBtn('删', 'danger', async function () {
        try {
          await apiFetch('/api/images/' + encodeURIComponent(img.id) + '?removeFile=1', { method: 'DELETE' });
          state.images = state.images.filter(function (x) { return x.id !== img.id; });
          renderImages();
        } catch (e) { showToast(e.message); }
      });

      grid.appendChild(card);
    });
  }

  function upsertImageLocal(img) {
    var idx = state.images.findIndex(function (x) { return x.id === img.id; });
    if (idx >= 0) state.images[idx] = img;
    else state.images.unshift(img);
  }

  function refillFormFromTask(task) {
    $('videoPrompt').value = task.prompt || '';
    setMode(task.mode || 'text');
    setRatio(task.aspectRatio || '16:9');
    $('videoSeconds').value = String(task.seconds || 5);
    $('secondsValue').textContent = String(task.seconds || 5);
    var opts = Array.from($('videoModelSelect').options).map(function (o) { return o.value; });
    if (opts.indexOf(task.model) >= 0) {
      $('videoModelSelect').value = task.model;
    } else {
      $('videoModelSelect').value = '__custom__';
      $('videoModelCustom').value = task.model || '';
    }
    syncModelConstraints();
    if (!$('videoSizeSelect').disabled && task.size) $('videoSizeSelect').value = task.size;
    $('videoSeed').value = task.seed != null ? String(task.seed) : '';
    state.firstFrame = task.firstFrame || '';
    state.lastFrame = task.lastFrame || '';
    renderKeyframePreviews();
    state.refImages = (task.referenceImages || []).map(function (p, idx) { return { path: p, name: '参考图 ' + (idx + 1) }; });
    state.refAudios = (task.referenceAudios || []).map(function (p, idx) { return { path: p, name: '参考音 ' + (idx + 1) }; });
    renderRefLists();
    switchStudioTab('video');
    showToast('已回填该视频参数');
  }

  async function extractTailAndContinue(taskId) {
    try {
      showToast('正在提取尾帧…');
      var res = await apiFetch('/api/tasks/' + encodeURIComponent(taskId) + '/extract-tail', { method: 'POST' });
      if (res.image) {
        upsertImageLocal(res.image);
        renderImages();
        sendImageToVideo(res.image, 'first');
        closeLightbox();
        showToast('尾帧已提取并设为首帧，可直接输入下一镜提示词！');
      }
    } catch (e) { showToast(e.message); }
  }

  // Lightboxes
  function openLightbox(task) {
    if (!task || !task.localFilePath) return;
    state.lightboxTaskId = task.id;
    $('lightboxVideo').src = apiUrl('/api/media/video/' + encodeURIComponent(task.id));
    $('lightboxPrompt').textContent = task.prompt;
    $('lightboxMeta').textContent =
      task.model + ' · ' + task.seconds + 's · ' + task.aspectRatio + ' · ' + task.size +
      (task.fileSizeBytes ? ' · ' + fmtBytes(task.fileSizeBytes) : '') +
      ' · ' + task.localFilePath;
    $('lbTailBtn').classList.toggle('hidden', !(state.settings && state.settings.ffmpegAvailable));
    $('lightboxBackdrop').classList.add('open');
  }
  function closeLightbox() {
    $('lightboxBackdrop').classList.remove('open');
    $('lightboxVideo').pause();
    $('lightboxVideo').removeAttribute('src');
    $('lightboxVideo').load();
    state.lightboxTaskId = null;
  }
  $('lbCloseBtn').addEventListener('click', closeLightbox);
  $('lightboxBackdrop').addEventListener('click', function (ev) { if (ev.target === $('lightboxBackdrop')) closeLightbox(); });
  $('lbRegenBtn').addEventListener('click', function () {
    var t = state.tasks.find(function (x) { return x.id === state.lightboxTaskId; });
    if (t) { closeLightbox(); refillFormFromTask(t); }
  });
  $('lbTailBtn').addEventListener('click', function () { if (state.lightboxTaskId) void extractTailAndContinue(state.lightboxTaskId); });
  $('lbFolderBtn').addEventListener('click', async function () {
    if (!state.lightboxTaskId) return;
    try { await apiFetch('/api/tasks/' + encodeURIComponent(state.lightboxTaskId) + '/open-folder', { method: 'POST' }); }
    catch (e) { showToast(e.message); }
  });
  $('lbCopyPathBtn').addEventListener('click', async function () {
    var t = state.tasks.find(function (x) { return x.id === state.lightboxTaskId; });
    if (t && t.localFilePath) {
      try { await navigator.clipboard.writeText(t.localFilePath); showToast('已复制本地路径'); }
      catch { showToast(t.localFilePath); }
    }
  });

  function openImageLightbox(img) {
    if (!img) return;
    state.lightboxImageId = img.id;
    $('imgLightboxImg').src = apiUrl('/api/media/image/' + encodeURIComponent(img.id));
    $('imgLightboxPrompt').textContent = img.prompt;
    $('imgLightboxMeta').textContent =
      img.model + ' · ' + (img.size || '') + (img.aspectRatio ? (' · ' + img.aspectRatio) : '') +
      (img.fileSizeBytes ? (' · ' + fmtBytes(img.fileSizeBytes)) : '') + ' · ' + img.localFilePath;
    $('imgLightboxBackdrop').classList.add('open');
  }
  function closeImageLightbox() {
    $('imgLightboxBackdrop').classList.remove('open');
    state.lightboxImageId = null;
  }
  $('ilbCloseBtn').addEventListener('click', closeImageLightbox);
  $('imgLightboxBackdrop').addEventListener('click', function (ev) { if (ev.target === $('imgLightboxBackdrop')) closeImageLightbox(); });
  $('ilbToFirstBtn').addEventListener('click', function () {
    var img = state.images.find(function (x) { return x.id === state.lightboxImageId; });
    if (img) { closeImageLightbox(); sendImageToVideo(img, 'first'); }
  });
  $('ilbToLastBtn').addEventListener('click', function () {
    var img = state.images.find(function (x) { return x.id === state.lightboxImageId; });
    if (img) { closeImageLightbox(); sendImageToVideo(img, 'last'); }
  });
  $('ilbToEditBtn').addEventListener('click', function () {
    var img = state.images.find(function (x) { return x.id === state.lightboxImageId; });
    if (img) { closeImageLightbox(); sendImageToEdit(img); }
  });
  $('ilbFolderBtn').addEventListener('click', async function () {
    if (!state.lightboxImageId) return;
    try { await apiFetch('/api/images/' + encodeURIComponent(state.lightboxImageId) + '/open-folder', { method: 'POST' }); }
    catch (e) { showToast(e.message); }
  });
  $('ilbCopyPathBtn').addEventListener('click', async function () {
    var img = state.images.find(function (x) { return x.id === state.lightboxImageId; });
    if (img && img.localFilePath) {
      try { await navigator.clipboard.writeText(img.localFilePath); showToast('已复制本地路径'); }
      catch { showToast(img.localFilePath); }
    }
  });

  function upsertTaskLocal(task) {
    var idx = state.tasks.findIndex(function (x) { return x.id === task.id; });
    if (idx >= 0) state.tasks[idx] = task;
    else state.tasks.unshift(task);
  }

  function upsertImageJobLocal(job) {
    var idx = state.imageJobs.findIndex(function (x) { return x.id === job.id; });
    var prevStatus = idx >= 0 ? state.imageJobs[idx].status : null;
    if (idx >= 0) state.imageJobs[idx] = job;
    else state.imageJobs.unshift(job);
    if (prevStatus && prevStatus !== 'succeeded' && job.status === 'succeeded') {
      showToast('图片生成完成，已存入图片画廊！');
    }
  }

  function renderActiveQueue() {
    var activeVideoStatuses = { queued: 1, submitting: 1, polling: 1, downloading: 1 };
    var activeImgStatuses = { queued: 1, generating: 1, saving: 1 };
    var activeVideos = state.tasks.filter(function (t) { return activeVideoStatuses[t.status]; });
    var visibleImgJobs = state.imageJobs.filter(function (j) { return activeImgStatuses[j.status] || j.status === 'failed'; });

    var totalCount = activeVideos.length + visibleImgJobs.length;
    $('activeQueueBlock').classList.toggle('hidden', totalCount === 0);
    $('activeQueueCount').textContent = String(totalCount);

    var qList = $('activeQueueList');
    qList.innerHTML = '';

    visibleImgJobs.forEach(function (j) {
      var isFailed = j.status === 'failed';
      var card = document.createElement('div');
      card.className = 'queue-card';
      card.innerHTML =
        '<div class="queue-top">' +
          '<span class="pill" style="flex-shrink:0;">🖼 生图</span>' +
          '<div class="queue-prompt"></div>' +
          '<div class="q-btns" style="display:flex;gap:4px;flex-shrink:0;"></div>' +
        '</div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + (isFailed ? 100 : (j.progress || 10)) + '%;' + (isFailed ? 'background:var(--danger);' : '') + '"></div></div>' +
        (j.error ? '<div class="media-err"></div>' : '') +
        '<div class="queue-meta"><span class="stage"></span><span>' + j.model + ' · ' + j.size + (j.aspectRatio ? (' · ' + j.aspectRatio) : '') + ' · ' + (j.progress || 0) + '%</span></div>';
      card.querySelector('.queue-prompt').textContent = j.prompt;
      card.querySelector('.stage').textContent = j.stageText || j.status;
      if (j.error) card.querySelector('.media-err').textContent = j.error;
      var btns = card.querySelector('.q-btns');
      if (isFailed) {
        var rb = document.createElement('button');
        rb.type = 'button'; rb.className = 'btn sm primary'; rb.textContent = '重试';
        rb.addEventListener('click', async function () {
          try { await apiFetch('/api/image-jobs/' + encodeURIComponent(j.id) + '/retry', { method: 'POST' }); }
          catch (e) { showToast(e.message); }
        });
        var db = document.createElement('button');
        db.type = 'button'; db.className = 'btn sm danger'; db.textContent = '移除';
        db.addEventListener('click', async function () {
          try { await apiFetch('/api/image-jobs/' + encodeURIComponent(j.id), { method: 'DELETE' }); }
          catch (e) { showToast(e.message); }
        });
        btns.appendChild(rb); btns.appendChild(db);
      } else {
        var cb = document.createElement('button');
        cb.type = 'button'; cb.className = 'btn sm danger'; cb.textContent = '取消';
        cb.addEventListener('click', async function () {
          try { await apiFetch('/api/image-jobs/' + encodeURIComponent(j.id) + '/cancel', { method: 'POST' }); }
          catch (e) { showToast(e.message); }
        });
        btns.appendChild(cb);
      }
      qList.appendChild(card);
    });

    activeVideos.forEach(function (t) {
      var card = document.createElement('div');
      card.className = 'queue-card';
      card.innerHTML =
        '<div class="queue-top">' +
          '<span class="pill" style="flex-shrink:0;">🎬 视频</span>' +
          '<div class="queue-prompt"></div>' +
          '<button class="btn sm danger" type="button" style="flex-shrink:0;">取消</button>' +
        '</div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + (t.progress || 5) + '%"></div></div>' +
        '<div class="queue-meta"><span class="stage"></span><span>' + t.model + ' · ' + t.seconds + 's · ' + t.aspectRatio + ' · ' + (t.progress || 0) + '%</span></div>';
      card.querySelector('.queue-prompt').textContent = t.prompt;
      card.querySelector('.stage').textContent = t.stageText || t.status;
      card.querySelector('button').addEventListener('click', async function () {
        try { await apiFetch('/api/tasks/' + encodeURIComponent(t.id) + '/cancel', { method: 'POST' }); }
        catch (e) { showToast(e.message); }
      });
      qList.appendChild(card);
    });
  }

  function renderTasks() {
    renderActiveQueue();
    var activeStatuses = { queued: 1, submitting: 1, polling: 1, downloading: 1 };

    var filter = $('statusFilter').value;
    var keyword = $('searchInput').value.trim().toLowerCase();
    var allFinished = state.tasks.filter(function (t) { return !activeStatuses[t.status]; });
    $('videoGalleryCount').textContent = String(allFinished.length);

    var finished = allFinished.filter(function (t) {
      if (filter === 'succeeded' && t.status !== 'succeeded') return false;
      if (filter === 'failed' && t.status !== 'failed' && t.status !== 'canceled') return false;
      if (filter === 'favorite' && !t.favorite) return false;
      if (keyword && (t.prompt || '').toLowerCase().indexOf(keyword) < 0) return false;
      return true;
    });

    var grid = $('videoGalleryGrid');
    grid.innerHTML = '';
    if (!finished.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">还没有已完成的视频。<br/>配置好 Agnes 免费 API Key 后，在左侧输入提示词即可免费生成！</div>';
      return;
    }

    var canFfmpeg = Boolean(state.settings && state.settings.ffmpegAvailable);
    finished.forEach(function (t) {
      var card = document.createElement('div');
      card.className = 'media-card';
      var isOk = t.status === 'succeeded' && t.localFilePath;
      var modeLabel = t.mode === 'keyframe' ? '首尾帧' : (t.mode === 'reference' ? '参考' : '文生');
      var badgeCls = isOk ? 'ok' : 'err';
      var badgeText = isOk ? (t.seconds + 's · ' + t.aspectRatio) : (t.status === 'canceled' ? '已取消' : '失败');

      card.innerHTML =
        '<div class="media-thumb">' +
          (isOk
            ? '<video muted loop preload="metadata" playsinline src="' + apiUrl('/api/media/video/' + encodeURIComponent(t.id)) + '"></video>'
            : '<div class="placeholder">' + (t.status === 'canceled' ? '任务已取消' : '生成失败，可点击重试') + '</div>') +
          '<div class="media-badges">' +
            '<span class="vbadge">' + modeLabel + '</span>' +
            '<span class="vbadge ' + badgeCls + '">' + badgeText + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="media-body">' +
          '<div class="media-prompt"></div>' +
          (t.error ? '<div class="media-err"></div>' : '') +
          '<div class="media-sub"><span>' + fmtTime(t.createdAt) + '</span><span>' + (t.fileSizeBytes ? fmtBytes(t.fileSizeBytes) : t.model) + '</span></div>' +
          '<div class="media-actions"></div>' +
        '</div>';

      card.querySelector('.media-prompt').textContent = t.prompt;
      if (t.error) card.querySelector('.media-err').textContent = t.error;

      if (isOk) {
        var thumb = card.querySelector('.media-thumb');
        var vid = card.querySelector('video');
        thumb.addEventListener('mouseenter', function () { vid.play().catch(function () {}); });
        thumb.addEventListener('mouseleave', function () { vid.pause(); vid.currentTime = 0; });
        thumb.addEventListener('click', function () { openLightbox(t); });
      }

      var acts = card.querySelector('.media-actions');
      function addBtn(text, cls, fn) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn sm ' + (cls || '');
        b.textContent = text;
        b.addEventListener('click', fn);
        acts.appendChild(b);
      }

      if (isOk) {
        addBtn('重拍', '', function () { refillFormFromTask(t); });
        if (canFfmpeg) addBtn('尾帧续拍', '', function () { void extractTailAndContinue(t.id); });
        addBtn('目录', '', async function () {
          try { await apiFetch('/api/tasks/' + encodeURIComponent(t.id) + '/open-folder', { method: 'POST' }); }
          catch (e) { showToast(e.message); }
        });
        addBtn(t.favorite ? '★' : '☆', '', async function () {
          try { await apiFetch('/api/tasks/' + encodeURIComponent(t.id) + '/favorite', { method: 'POST' }); }
          catch (e) { showToast(e.message); }
        });
      } else {
        addBtn('重试', 'primary', async function () {
          try { await apiFetch('/api/tasks/' + encodeURIComponent(t.id) + '/retry', { method: 'POST' }); }
          catch (e) { showToast(e.message); }
        });
        addBtn('改参', '', function () { refillFormFromTask(t); });
      }
      addBtn('删除', 'danger', async function () {
        try {
          await apiFetch('/api/tasks/' + encodeURIComponent(t.id) + '?removeFile=1', { method: 'DELETE' });
          state.tasks = state.tasks.filter(function (x) { return x.id !== t.id; });
          renderTasks();
        } catch (e) { showToast(e.message); }
      });

      grid.appendChild(card);
    });
  }

  $('statusFilter').addEventListener('change', function () {
    if (state.activeGallery === 'video') renderTasks(); else renderImages();
  });
  $('searchInput').addEventListener('input', function () {
    if (state.activeGallery === 'video') renderTasks(); else renderImages();
  });

  // Token Usage Rendering
  function renderUsage() {
    var u = state.usage || { totalCalls: 0, totalInputTokens: 0, totalOutputTokens: 0, totalTokens: 0, byModel: [], recent: [] };
    $('topUsageTokens').textContent = fmtNum(u.totalTokens);
    $('statCalls').textContent = fmtNum(u.totalCalls);
    $('statTotal').textContent = fmtNum(u.totalTokens);
    $('statIn').textContent = fmtNum(u.totalInputTokens);
    $('statOut').textContent = fmtNum(u.totalOutputTokens);

    var byEl = $('usageByModelList');
    byEl.innerHTML = '';
    if (!u.byModel || !u.byModel.length) {
      byEl.innerHTML = '<div class="hint">暂无优化调用记录</div>';
    } else {
      u.byModel.forEach(function (m) {
        var row = document.createElement('div');
        row.className = 'key-row';
        row.innerHTML =
          '<div class="key-row-top"><strong></strong><span class="pill">' + m.calls + ' 次 · ' + fmtNum(m.totalTokens) + ' tokens</span></div>' +
          '<div class="hint">输入 ' + fmtNum(m.inputTokens) + ' · 输出 ' + fmtNum(m.outputTokens) + '</div>';
        row.querySelector('strong').textContent = m.provider + ' / ' + m.model;
        byEl.appendChild(row);
      });
    }

    var recEl = $('usageRecentList');
    recEl.innerHTML = '';
    if (!u.recent || !u.recent.length) {
      recEl.innerHTML = '<div class="hint">点击「✨ 优化」后这里会显示每次 Token 明细</div>';
    } else {
      u.recent.forEach(function (r) {
        var row = document.createElement('div');
        row.className = 'key-row';
        var targetLabel = r.target === 'video' ? '视频' : (r.target === 'character' ? '角色' : '图片');
        row.innerHTML =
          '<div class="key-row-top">' +
            '<span><span class="pill">' + targetLabel + '</span> <strong class="mname"></strong></span>' +
            '<span class="hint">' + fmtTime(r.timestamp) + '</span>' +
          '</div>' +
          '<div class="hint">输入 ' + fmtNum(r.inputTokens) + ' + 输出 ' + fmtNum(r.outputTokens) + ' = <strong>' + fmtNum(r.totalTokens) + '</strong> tokens' + (r.estimated ? '（估算）' : '（精确）') + '</div>' +
          '<div class="hint prev" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>';
        row.querySelector('.mname').textContent = r.model;
        row.querySelector('.prev').textContent = r.promptPreview || '';
        recEl.appendChild(row);
      });
    }
  }

  // Character Library UI & Actions
  function applyCharacterToForm(ch, target) {
    var isVideo = target === 'video';
    var ta = $(isVideo ? 'videoPrompt' : 'imagePrompt');
    var trait = (ch.appearancePrompt || '').trim();
    if (trait) {
      var cur = ta.value.trim();
      if (cur.indexOf(trait) < 0) {
        ta.value = cur ? (trait + '，' + cur) : trait;
      }
    }
    var refs = ch.referenceImages || [];
    if (refs.length > 0) {
      if (isVideo) {
        if (refs.length === 1) {
          state.firstFrame = refs[0];
          setMode('keyframe');
          renderKeyframePreviews();
        } else {
          state.refImages = refs.slice(0, 5).map(function (p, i) { return { path: p, name: ch.name + ' 立绘 ' + (i + 1) }; });
          setMode('reference');
          renderRefLists();
        }
      } else {
        state.imgEditRefs = refs.slice(0, 5).map(function (p, i) { return { path: p, name: ch.name + ' 立绘 ' + (i + 1) }; });
        setImgMode('edit');
        renderImgEditRefs();
      }
    }
    switchStudioTab(target);
    closeAllDrawers();
    showToast('已带入角色「' + ch.name + '」' + (refs.length ? ('（含 ' + refs.length + ' 张立绘）') : ''));
  }

  function renderCharDraftRefs() {
    var box = $('charRefsList');
    box.innerHTML = '';
    state.charDraftRefs.forEach(function (item, i) {
      var row = document.createElement('div');
      row.className = 'ref-item';
      row.innerHTML =
        '<img src="' + filePreviewUrl(item.path) + '" alt="" />' +
        '<div class="ref-meta"><div class="tag">立绘 ' + (i + 1) + '</div><div class="name"></div></div>' +
        '<button class="btn sm danger" type="button">移除</button>';
      row.querySelector('.name').textContent = item.name;
      row.querySelector('button').addEventListener('click', function () {
        state.charDraftRefs.splice(i, 1);
        renderCharDraftRefs();
      });
      box.appendChild(row);
    });
  }

  function resetCharForm() {
    state.editingCharId = null;
    state.charDraftRefs = [];
    $('charNameInput').value = '';
    $('charNotesInput').value = '';
    $('charAppearanceInput').value = '';
    $('saveCharBtn').textContent = '💾 保存角色';
    renderCharDraftRefs();
  }

  function renderCharacters() {
    var list = state.characters || [];
    $('topCharCount').textContent = String(list.length);
    $('charDrawerCount').textContent = String(list.length);

    function fillChips(containerId, target) {
      var box = $(containerId);
      box.innerHTML = '';
      if (!list.length) {
        box.innerHTML = '<span class="hint">暂无保存角色，点右侧「+ 管理角色库」上传立绘与外貌词</span>';
        return;
      }
      list.forEach(function (ch) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.style.display = 'inline-flex';
        b.style.alignItems = 'center';
        b.style.gap = '4px';
        if (ch.referenceImages && ch.referenceImages[0]) {
          var im = document.createElement('img');
          im.src = filePreviewUrl(ch.referenceImages[0]);
          im.style.width = '14px';
          im.style.height = '14px';
          im.style.borderRadius = '50%';
          im.style.objectFit = 'cover';
          b.appendChild(im);
        }
        var sp = document.createElement('span');
        sp.textContent = ch.name;
        b.appendChild(sp);
        b.addEventListener('click', function () { applyCharacterToForm(ch, target); });
        box.appendChild(b);
      });
    }
    fillChips('videoCharChips', 'video');
    fillChips('imageCharChips', 'image');

    var drawerList = $('charList');
    drawerList.innerHTML = '';
    if (!list.length) {
      drawerList.innerHTML = '<div class="hint">还没有保存任何角色</div>';
      return;
    }
    list.forEach(function (ch) {
      var card = document.createElement('div');
      card.className = 'key-row';
      var thumbHtml = ch.referenceImages && ch.referenceImages[0]
        ? '<img src="' + filePreviewUrl(ch.referenceImages[0]) + '" style="width:42px;height:42px;object-fit:cover;border-radius:6px;flex-shrink:0;" alt="" />'
        : '<div style="width:42px;height:42px;display:flex;align-items:center;justify-content:center;background:var(--bg-elev);border-radius:6px;flex-shrink:0;">🎭</div>';
      card.innerHTML =
        '<div style="display:flex;gap:8px;align-items:flex-start;">' +
          thumbHtml +
          '<div style="flex:1;min-width:0;">' +
            '<div style="display:flex;justify-content:space-between;gap:6px;">' +
              '<strong class="cname"></strong>' +
              '<span class="hint">' + (ch.referenceImages ? ch.referenceImages.length : 0) + ' 张立绘</span>' +
            '</div>' +
            '<div class="hint cap" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;"></div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">' +
          '<button class="btn sm primary" data-act="img" type="button">填入生图</button>' +
          '<button class="btn sm" data-act="vid" type="button">填入视频</button>' +
          '<button class="btn sm" data-act="edit" type="button">编辑</button>' +
          '<button class="btn sm danger" data-act="del" type="button">删除</button>' +
        '</div>';
      card.querySelector('.cname').textContent = ch.name + (ch.notes ? (' · ' + ch.notes) : '');
      card.querySelector('.cap').textContent = ch.appearancePrompt || '（仅立绘参考图）';
      card.querySelector('[data-act="img"]').addEventListener('click', function () { applyCharacterToForm(ch, 'image'); });
      card.querySelector('[data-act="vid"]').addEventListener('click', function () { applyCharacterToForm(ch, 'video'); });
      card.querySelector('[data-act="edit"]').addEventListener('click', function () {
        state.editingCharId = ch.id;
        $('charNameInput').value = ch.name || '';
        $('charNotesInput').value = ch.notes || '';
        $('charAppearanceInput').value = ch.appearancePrompt || '';
        state.charDraftRefs = (ch.referenceImages || []).map(function (p, idx) { return { path: p, name: '立绘 ' + (idx + 1) }; });
        $('saveCharBtn').textContent = '💾 更新角色';
        renderCharDraftRefs();
      });
      card.querySelector('[data-act="del"]').addEventListener('click', async function () {
        try {
          await apiFetch('/api/characters/' + encodeURIComponent(ch.id), { method: 'DELETE' });
          state.characters = state.characters.filter(function (x) { return x.id !== ch.id; });
          renderCharacters();
        } catch (e) { showToast(e.message); }
      });
      drawerList.appendChild(card);
    });
  }

  function upsertCharacterLocal(ch) {
    var idx = state.characters.findIndex(function (x) { return x.id === ch.id; });
    if (idx >= 0) state.characters[idx] = ch;
    else state.characters.unshift(ch);
  }

  $('addCharRefBtn').addEventListener('click', function () {
    if (state.charDraftRefs.length >= 3) { showToast('每个角色最多保存 3 张立绘'); return; }
    $('charRefInput').click();
  });
  $('charRefInput').addEventListener('change', async function (ev) {
    var files = Array.from(ev.target.files || []); ev.target.value = '';
    for (var i = 0; i < files.length; i++) {
      if (state.charDraftRefs.length >= 3) break;
      try { state.charDraftRefs.push({ path: (await uploadLocalFile(files[i], 'image')).localFilePath, name: files[i].name }); }
      catch (e) { showToast(e.message); }
    }
    renderCharDraftRefs();
  });
  $('resetCharFormBtn').addEventListener('click', resetCharForm);
  $('saveCharBtn').addEventListener('click', async function () {
    var name = $('charNameInput').value.trim();
    if (!name) { showToast('请输入角色名称'); return; }
    try {
      var res = await apiFetch('/api/characters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: state.editingCharId || undefined,
          name: name,
          notes: $('charNotesInput').value.trim(),
          appearancePrompt: $('charAppearanceInput').value.trim(),
          referenceImages: state.charDraftRefs.map(function (x) { return x.path; })
        })
      });
      upsertCharacterLocal(res.character);
      renderCharacters();
      resetCharForm();
      showToast('角色「' + res.character.name + '」已保存');
    } catch (e) { showToast(e.message); }
  });
  $('charAutoLookupBtn').addEventListener('click', async function () {
    var name = $('charNameInput').value.trim();
    var notes = $('charNotesInput').value.trim();
    if (!name) { showToast('请先输入角色名称'); return; }
    var btn = $('charAutoLookupBtn');
    btn.disabled = true;
    btn.textContent = '联网检索中…';
    try {
      var query = notes ? (name + ' ' + notes) : name;
      var chosen = parseModelVal($('setOptModel').value);
      var res = await apiFetch('/api/llm/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: 'character',
          prompt: query,
          webSearch: true,
          webQuery: query,
          provider: chosen.provider,
          model: chosen.model
        })
      });
      $('charAppearanceInput').value = res.optimizedPrompt;
      if (res.usage) { state.usage = res.usage; renderUsage(); }
      var refs = res.webReferences || [];
      showToast(refs.length ? ('已联网参考 ' + refs.length + ' 条资料填入外貌词') : '未查到公开资料，已按模型记忆补全（建议配合立绘）');
    } catch (e) { showToast(e.message); }
    finally {
      btn.disabled = false;
      btn.textContent = '🌐 联网自动填外貌';
    }
  });

  // Drawers
  function closeAllDrawers() {
    $('drawerBackdrop').classList.remove('open');
    $('settingsDrawer').classList.remove('open');
    $('usageDrawer').classList.remove('open');
    $('charDrawer').classList.remove('open');
  }
  function openCharDrawer() {
    closeAllDrawers();
    renderCharacters();
    $('drawerBackdrop').classList.add('open');
    $('charDrawer').classList.add('open');
  }
  $('openCharBtn').addEventListener('click', openCharDrawer);
  $('videoManageCharBtn').addEventListener('click', openCharDrawer);
  $('imageManageCharBtn').addEventListener('click', openCharDrawer);
  $('closeCharBtn').addEventListener('click', closeAllDrawers);
  $('openSettingsBtn').addEventListener('click', function () {
    closeAllDrawers();
    $('drawerBackdrop').classList.add('open');
    $('settingsDrawer').classList.add('open');
  });
  $('openUsageBtn').addEventListener('click', function () {
    closeAllDrawers();
    renderUsage();
    $('drawerBackdrop').classList.add('open');
    $('usageDrawer').classList.add('open');
  });
  $('closeSettingsBtn').addEventListener('click', closeAllDrawers);
  $('closeUsageBtn').addEventListener('click', closeAllDrawers);
  $('drawerBackdrop').addEventListener('click', closeAllDrawers);

  $('resetUsageBtn').addEventListener('click', async function () {
    try {
      var res = await apiFetch('/api/llm/usage', { method: 'DELETE' });
      state.usage = res.usage;
      renderUsage();
      showToast('已清空 Token 统计记录');
    } catch (e) { showToast(e.message); }
  });

  $('refreshModelsBtn').addEventListener('click', async function () {
    try {
      state.llm = await apiFetch('/api/llm/models');
      renderLlmSelectors();
      showToast('已刷新 DSH 模型列表（' + (state.llm.models || []).length + ' 个）');
    } catch (e) { showToast(e.message); }
  });

  // Settings rendering & actions
  function renderSettings() {
    var s = state.settings;
    if (!s) return;
    $('regionBadge').textContent = s.region === 'cn' ? '国内站' : (s.region === 'global' ? '国际站' : '自定义节点');
    var activeKeys = (s.keys || []).filter(function (k) { return k.enabled; }).length;
    var keyBadge = $('keyCountBadge');
    if (activeKeys > 0) {
      keyBadge.textContent = 'Key 池: ' + activeKeys + ' 个可用';
      keyBadge.className = 'pill';
    } else if (s.hasEnvKeyFallback) {
      keyBadge.textContent = '使用环境变量 Key';
      keyBadge.className = 'pill';
    } else {
      keyBadge.textContent = '未配置 Key';
      keyBadge.className = 'pill warn';
    }

    $('setRegion').value = s.region;
    $('setCustomBaseUrl').value = s.customBaseUrl || '';
    $('customUrlField').classList.toggle('hidden', s.region !== 'custom');
    $('setOutputDir').value = s.outputDir || '';
    $('setRpmSec').value = String(Math.round((s.rpmIntervalMs || 6000) / 1000));
    $('setPollSec').value = String(Math.round((s.pollIntervalMs || 4000) / 1000));
    $('setQueueFullRetries').value = String(s.queueFullMaxRetries || 20);
    syncWebSourceCheckboxes(s.webSearchSources || ['dsh', 'moegirl', 'bing', 'wikipedia']);
    $('envKeyHint').textContent = s.hasEnvKeyFallback
      ? '✓ 已检测到环境变量 AGNES_API_KEY（Key 池为空时自动兜底）'
      : '提示：可在 platform.agnes-ai.cn 免费申请 API Key';

    var list = $('keyList');
    list.innerHTML = '';
    (s.keys || []).forEach(function (k) {
      var row = document.createElement('div');
      row.className = 'key-row';
      var statusText = !k.enabled ? '已停用' : (k.inCooldown ? ('冷却中 ' + Math.ceil(k.cooldownRemainingMs / 1000) + 's') : '可用');
      row.innerHTML =
        '<div class="key-row-top">' +
          '<div><strong></strong> <span class="hint">' + k.keyMasked + '</span></div>' +
          '<div style="display:flex;gap:4px;">' +
            '<button class="btn sm" data-act="toggle" type="button">' + (k.enabled ? '停用' : '启用') + '</button>' +
            '<button class="btn sm danger" data-act="del" type="button">删除</button>' +
          '</div>' +
        '</div>' +
        '<div class="hint">状态：' + statusText + ' · 成功 ' + k.successCount + ' / 失败 ' + k.failCount + (k.lastError ? (' · ' + k.lastError) : '') + '</div>';
      row.querySelector('strong').textContent = k.label;
      row.querySelector('[data-act="toggle"]').addEventListener('click', async function () {
        try {
          var res = await apiFetch('/api/keys/' + encodeURIComponent(k.id) + '/toggle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: !k.enabled })
          });
          state.settings = res.settings;
          renderSettings();
        } catch (e) { showToast(e.message); }
      });
      row.querySelector('[data-act="del"]').addEventListener('click', async function () {
        try {
          var res = await apiFetch('/api/keys/' + encodeURIComponent(k.id), { method: 'DELETE' });
          state.settings = res.settings;
          renderSettings();
        } catch (e) { showToast(e.message); }
      });
      list.appendChild(row);
    });
    renderLlmSelectors();
  }

  $('setRegion').addEventListener('change', function () {
    $('customUrlField').classList.toggle('hidden', $('setRegion').value !== 'custom');
  });
  $('addKeyBtn').addEventListener('click', async function () {
    var keyVal = $('newKeyValue').value.trim();
    var labelVal = $('newKeyLabel').value.trim();
    if (!keyVal) { showToast('请输入 API Key'); return; }
    try {
      var res = await apiFetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: keyVal, label: labelVal })
      });
      $('newKeyValue').value = '';
      $('newKeyLabel').value = '';
      state.settings = res.settings;
      renderSettings();
      showToast('已添加到 Key 池');
    } catch (e) { showToast(e.message); }
  });
  $('testConnBtn').addEventListener('click', async function () {
    var resEl = $('testConnResult');
    resEl.textContent = '测试中…';
    try {
      var res = await apiFetch('/api/keys/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawKey: $('newKeyValue').value.trim() || undefined })
      });
      resEl.textContent = (res.ok ? '✓ ' : '✗ ') + res.message;
    } catch (e) { resEl.textContent = '✗ ' + e.message; }
  });
  $('saveSettingsBtn').addEventListener('click', async function () {
    try {
      var chosen = parseModelVal($('setOptModel').value);
      var res = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          region: $('setRegion').value,
          customBaseUrl: $('setCustomBaseUrl').value.trim(),
          outputDir: $('setOutputDir').value.trim(),
          rpmIntervalMs: Math.max(0, Number($('setRpmSec').value) || 0) * 1000,
          pollIntervalMs: Math.max(1, Number($('setPollSec').value) || 4) * 1000,
          queueFullMaxRetries: Math.min(60, Math.max(1, Number($('setQueueFullRetries').value) || 20)),
          webSearchSources: getEnabledWebSources(),
          optimizerProvider: chosen.provider || '',
          optimizerModel: chosen.model || ''
        })
      });
      state.settings = res.settings;
      renderSettings();
      showToast('设置已保存');
      closeAllDrawers();
    } catch (e) { showToast(e.message); }
  });

  // SSE subscription
  function connectSse() {
    var es = new EventSource(apiUrl('/api/events'));
    es.addEventListener('task:updated', function (ev) {
      try { upsertTaskLocal(JSON.parse(ev.data)); renderTasks(); } catch {}
    });
    es.addEventListener('task:deleted', function (ev) {
      try {
        var d = JSON.parse(ev.data);
        state.tasks = state.tasks.filter(function (x) { return x.id !== d.id; });
        renderTasks();
      } catch {}
    });
    es.addEventListener('image:created', function (ev) {
      try { upsertImageLocal(JSON.parse(ev.data)); renderImages(); } catch {}
    });
    es.addEventListener('image:updated', function (ev) {
      try { upsertImageLocal(JSON.parse(ev.data)); renderImages(); } catch {}
    });
    es.addEventListener('image:deleted', function (ev) {
      try {
        var d = JSON.parse(ev.data);
        state.images = state.images.filter(function (x) { return x.id !== d.id; });
        renderImages();
      } catch {}
    });
    es.addEventListener('imageJob:updated', function (ev) {
      try { upsertImageJobLocal(JSON.parse(ev.data)); renderActiveQueue(); } catch {}
    });
    es.addEventListener('imageJob:deleted', function (ev) {
      try {
        var d = JSON.parse(ev.data);
        state.imageJobs = state.imageJobs.filter(function (x) { return x.id !== d.id; });
        renderActiveQueue();
      } catch {}
    });
    es.addEventListener('character:updated', function (ev) {
      try { upsertCharacterLocal(JSON.parse(ev.data)); renderCharacters(); } catch {}
    });
    es.addEventListener('character:deleted', function (ev) {
      try {
        var d = JSON.parse(ev.data);
        state.characters = state.characters.filter(function (x) { return x.id !== d.id; });
        renderCharacters();
      } catch {}
    });
    es.addEventListener('usage:updated', function (ev) {
      try { state.usage = JSON.parse(ev.data); renderUsage(); } catch {}
    });
    es.addEventListener('settings:updated', function (ev) {
      try { state.settings = JSON.parse(ev.data); renderSettings(); } catch {}
    });
  }

  async function bootstrap() {
    try {
      var data = await apiFetch('/api/state');
      state.settings = data.settings;
      state.tasks = data.tasks || [];
      state.images = data.images || [];
      state.imageJobs = data.imageJobs || [];
      state.characters = data.characters || [];
      state.llm = data.llm || { available: false, defaultModel: null, models: [] };
      state.usage = data.usage || state.usage;
      renderSettings();
      renderTasks();
      renderImages();
      renderCharacters();
      renderUsage();
      connectSse();
    } catch (e) {
      showToast('初始化失败：' + e.message);
    }
  }
  void bootstrap();
})();
</script>
</body>
</html>`
}
