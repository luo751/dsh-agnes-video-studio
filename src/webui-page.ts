export function renderWebUiHtml(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Agnes 免费视频生成台</title>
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
    gap: 12px;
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
  .top-actions { display: flex; align-items: center; gap: 8px; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    padding: 6px 12px; border-radius: var(--radius-sm);
    border: 1px solid var(--border); background: var(--bg-card); color: var(--text-1);
    font-size: 12px; font-weight: 500; transition: all 0.15s ease;
  }
  .btn:hover { background: var(--bg-elev); border-color: var(--border-strong); }
  .btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .btn.primary:hover { filter: brightness(1.08); }
  .btn.primary:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn.danger { color: var(--danger); }
  .btn.sm { padding: 4px 8px; font-size: 11px; }

  /* Main 2-column layout */
  .workspace {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 370px 1fr;
    overflow: hidden;
  }
  @media (max-width: 860px) {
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
  .mode-btn {
    padding: 7px 6px; border-radius: var(--radius-sm); font-size: 12px;
    border: 1px solid var(--border); background: var(--bg-base); color: var(--text-2);
    transition: all 0.15s;
  }
  .mode-btn.active { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }

  .field { display: flex; flex-direction: column; gap: 5px; }
  .field label { font-size: 12px; font-weight: 500; color: var(--text-2); display: flex; justify-content: space-between; align-items: center; }
  .field .hint { font-size: 11px; color: var(--text-3); font-weight: 400; }
  textarea, input[type="text"], input[type="password"], input[type="number"], select {
    width: 100%; padding: 8px 10px; border-radius: var(--radius-sm);
    border: 1px solid var(--border); background: var(--bg-base); color: var(--text-1);
    outline: none; transition: border-color 0.15s;
  }
  textarea:focus, input:focus, select:focus { border-color: var(--accent); }
  textarea { resize: vertical; min-height: 86px; }

  .chips { display: flex; flex-wrap: wrap; gap: 5px; }
  .chip {
    padding: 2px 8px; border-radius: 999px; font-size: 11px;
    border: 1px solid var(--border); background: var(--bg-base); color: var(--text-2);
  }
  .chip:hover { border-color: var(--accent); color: var(--accent); }

  .ratio-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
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
  .upload-box img { width: 100%; max-height: 110px; object-fit: cover; border-radius: 5px; display: block; margin-bottom: 6px; }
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

  /* Free First-Frame Image Strip */
  .img-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .img-card {
    border: 1px solid var(--border); border-radius: var(--radius-sm); overflow: hidden; background: var(--bg-base);
  }
  .img-card img { width: 100%; aspect-ratio: 16/9; object-fit: cover; display: block; }
  .img-card-actions { padding: 6px; display: flex; flex-wrap: wrap; gap: 4px; }

  /* Right Column: Queue + Gallery */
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
  .filter-bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .filter-bar input { width: 170px; padding: 5px 8px; font-size: 12px; }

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

  /* Video Gallery */
  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(255px, 1fr));
    gap: 12px;
  }
  .video-card {
    border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-card);
    overflow: hidden; display: flex; flex-direction: column; transition: border-color 0.15s;
  }
  .video-card:hover { border-color: var(--border-strong); }
  .video-thumb {
    position: relative; aspect-ratio: 16/9; background: #0b0d12; cursor: pointer; overflow: hidden;
    display: flex; align-items: center; justify-content: center;
  }
  .video-thumb video { width: 100%; height: 100%; object-fit: cover; display: block; }
  .video-thumb .placeholder { padding: 14px; text-align: center; color: #94a3b8; font-size: 12px; }
  .video-badges {
    position: absolute; top: 6px; left: 6px; right: 6px; display: flex; justify-content: space-between; pointer-events: none;
  }
  .vbadge {
    padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 600;
    background: rgba(0,0,0,0.68); color: #fff; backdrop-filter: blur(4px);
  }
  .vbadge.ok { background: rgba(22, 163, 74, 0.85); }
  .vbadge.err { background: rgba(220, 38, 38, 0.88); }
  .video-body { padding: 10px; display: flex; flex-direction: column; gap: 7px; flex: 1; }
  .video-prompt {
    font-size: 12px; color: var(--text-1);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    min-height: 36px;
  }
  .video-err { font-size: 11px; color: var(--danger); background: rgba(220, 38, 38, 0.08); padding: 5px 7px; border-radius: 5px; }
  .video-sub { font-size: 11px; color: var(--text-3); display: flex; justify-content: space-between; }
  .video-actions { display: flex; flex-wrap: wrap; gap: 5px; margin-top: auto; }

  .empty-state {
    border: 1px dashed var(--border-strong); border-radius: var(--radius);
    padding: 36px 20px; text-align: center; color: var(--text-3);
  }

  /* Drawer & Lightbox */
  .backdrop {
    position: fixed; inset: 0; background: rgba(0,0,0,0.52); z-index: 50;
    display: none; align-items: center; justify-content: center;
  }
  .backdrop.open { display: flex; }
  .drawer {
    position: fixed; top: 0; right: 0; bottom: 0; width: min(440px, 94vw);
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

  .lightbox-box {
    width: min(900px, 92vw); max-height: 90vh; background: var(--bg-base);
    border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden;
    display: flex; flex-direction: column;
  }
  .lightbox-box video { width: 100%; max-height: 68vh; background: #000; display: block; }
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
      <h1>Agnes 免费视频生成台</h1>
      <span class="pill zero">0 Token 纯面板</span>
      <span class="pill" id="regionBadge">国内站</span>
      <span class="pill" id="keyCountBadge">未配置 Key</span>
    </div>
    <div class="top-actions">
      <button class="btn" id="openSettingsBtn" type="button">⚙ 设置与 Key 池</button>
    </div>
  </header>

  <main class="workspace">
    <!-- Left Column: Generator Form -->
    <aside class="studio-col">
      <div class="tabs">
        <button class="tab-btn active" data-tab="video" type="button">🎬 生成视频</button>
        <button class="tab-btn" data-tab="image" type="button">🖼 免费首帧生图</button>
      </div>

      <!-- VIDEO TAB -->
      <div id="tabVideo" style="display:flex;flex-direction:column;gap:12px;">
        <div class="mode-bar">
          <button class="mode-btn active" data-mode="text" type="button">文生视频</button>
          <button class="mode-btn" data-mode="keyframe" type="button">首尾帧</button>
          <button class="mode-btn" data-mode="reference" type="button">多图音参考</button>
        </div>

        <div class="field">
          <label>提示词 (Prompt) <span class="hint">中英文皆可</span></label>
          <textarea id="videoPrompt" placeholder="例如：夜雨里漂过水洼的纸船，暖黄路灯倒影，缓慢推近，电影感柔焦..."></textarea>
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
              <div class="upload-box" id="firstFrameBox">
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
              <div class="upload-box" id="lastFrameBox">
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
            <label>模型</label>
            <select id="videoModelSelect">
              <option value="agnes-video-2.5-flash">agnes-video-2.5-flash (免费)</option>
              <option value="agnes-video-2.5">agnes-video-2.5</option>
              <option value="agnes-video-3.0-preview">agnes-video-3.0-preview</option>
              <option value="__custom__">自定义模型...</option>
            </select>
            <input type="text" id="videoModelCustom" class="hidden" placeholder="输入模型 ID" />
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

      <!-- FREE FIRST-FRAME IMAGE TAB -->
      <div id="tabImage" class="hidden" style="display:flex;flex-direction:column;gap:12px;">
        <div class="field">
          <label>首帧图提示词 <span class="hint">调用免费 agnes-image-2.5-flash</span></label>
          <textarea id="imagePrompt" placeholder="描述你想锁定的首帧画面，出图后可一键设为视频首帧..."></textarea>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>尺寸</label>
            <select id="imageSize">
              <option value="1024x576">1024×576 (16:9)</option>
              <option value="576x1024">576×1024 (9:16)</option>
              <option value="1024x1024">1024×1024 (1:1)</option>
              <option value="1024x768">1024×768 (4:3)</option>
            </select>
          </div>
          <div class="field">
            <label>生成张数</label>
            <select id="imageCount">
              <option value="1">1 张</option>
              <option value="2">2 张</option>
              <option value="4">4 张</option>
            </select>
          </div>
        </div>
        <button class="btn primary" id="submitImageBtn" type="button" style="padding:9px;">
          ✨ 免费生成首帧图
        </button>
        <div class="field">
          <label>已生成 / 已提取的帧图 <span class="hint">一键填入视频表单</span></label>
          <div class="img-grid" id="imageGallery"></div>
        </div>
      </div>
    </aside>

    <!-- Right Column: Queue + Gallery -->
    <section class="content-col">
      <div id="activeQueueBlock" class="hidden">
        <div class="section-head" style="margin-bottom:8px;">
          <h2>⏳ 进行中队列 (<span id="activeQueueCount">0</span>)</h2>
        </div>
        <div class="queue-list" id="activeQueueList"></div>
      </div>

      <div class="section-head">
        <h2>🎞 作品画廊 (<span id="galleryCount">0</span>)</h2>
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

      <div class="gallery-grid" id="galleryGrid"></div>
    </section>
  </main>

  <!-- Settings Drawer -->
  <div class="backdrop" id="drawerBackdrop"></div>
  <div class="drawer" id="settingsDrawer">
    <div class="section-head">
      <h2>⚙ Agnes 节点与多 Key 池设置</h2>
      <button class="btn sm" id="closeSettingsBtn" type="button">关闭</button>
    </div>

    <div class="field">
      <label>API 节点区域</label>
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
      <label>免费 API Key 池 <span class="hint">可填多个，429 自动轮切</span></label>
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
      <label>本地 MP4 保存目录</label>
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

    <button class="btn primary" id="saveSettingsBtn" type="button" style="padding:9px;">保存设置</button>
  </div>

  <!-- Cinema Lightbox -->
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

  <div class="toast" id="toast"></div>

<script>
(function () {
  var state = {
    settings: null,
    tasks: [],
    images: [],
    mode: 'text',
    ratio: '16:9',
    firstFrame: '',
    lastFrame: '',
    refImages: [],
    refAudios: [],
    lightboxTaskId: null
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
    el._t = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function fmtBytes(n) {
    if (!n) return '';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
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
  function applyThemeFromQuery() {
    var params = new URLSearchParams(location.search);
    var t = params.get('theme');
    if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
  }
  applyThemeFromQuery();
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

  // Tab switch
  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-tab');
      document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
      $('tabVideo').classList.toggle('hidden', target !== 'video');
      $('tabImage').classList.toggle('hidden', target !== 'image');
    });
  });

  // Mode switch
  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-mode') === mode);
    });
    $('keyframeSection').classList.toggle('hidden', mode !== 'keyframe');
    $('referenceSection').classList.toggle('hidden', mode !== 'reference');
  }
  document.querySelectorAll('.mode-btn').forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });

  // Prompt chips
  $('promptChips').addEventListener('click', function (ev) {
    var btn = ev.target.closest('.chip');
    if (!btn) return;
    var add = btn.getAttribute('data-add');
    var ta = $('videoPrompt');
    ta.value = ta.value.trim() ? (ta.value.trim().replace(/[，,。.]$/, '') + '，' + add) : add;
    ta.focus();
  });

  // Model & 720P flash guard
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

  // Seconds slider
  $('videoSeconds').addEventListener('input', function (ev) {
    $('secondsValue').textContent = ev.target.value;
  });

  // Ratio buttons
  function setRatio(r) {
    state.ratio = r;
    document.querySelectorAll('.ratio-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-ratio') === r);
    });
  }
  $('ratioRow').addEventListener('click', function (ev) {
    var b = ev.target.closest('.ratio-btn');
    if (b) setRatio(b.getAttribute('data-ratio'));
  });

  // File upload helpers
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
    var f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    try {
      var up = await uploadLocalFile(f, 'image');
      state.firstFrame = up.localFilePath;
      renderKeyframePreviews();
    } catch (e) { showToast(e.message); }
  });

  $('lastFrameInput').addEventListener('change', async function (ev) {
    var f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    try {
      var up = await uploadLocalFile(f, 'image');
      state.lastFrame = up.localFilePath;
      renderKeyframePreviews();
    } catch (e) { showToast(e.message); }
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
      row.querySelector('button').addEventListener('click', function () {
        state.refImages.splice(i, 1);
        renderRefLists();
      });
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
      row.querySelector('button').addEventListener('click', function () {
        state.refAudios.splice(i, 1);
        renderRefLists();
      });
      audBox.appendChild(row);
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

  $('refImageInput').addEventListener('change', async function (ev) {
    var files = Array.from(ev.target.files || []);
    ev.target.value = '';
    for (var i = 0; i < files.length; i++) {
      if (state.refImages.length >= 5) { showToast('已达上限（最多 5 张参考图）'); break; }
      try {
        var up = await uploadLocalFile(files[i], 'image');
        state.refImages.push({ path: up.localFilePath, name: files[i].name });
      } catch (e) { showToast(e.message); }
    }
    renderRefLists();
  });

  $('refAudioInput').addEventListener('change', async function (ev) {
    var files = Array.from(ev.target.files || []);
    ev.target.value = '';
    for (var i = 0; i < files.length; i++) {
      if (state.refAudios.length >= 3) { showToast('已达上限（最多 3 段参考音频）'); break; }
      try {
        var up = await uploadLocalFile(files[i], 'audio');
        state.refAudios.push({ path: up.localFilePath, name: files[i].name });
      } catch (e) { showToast(e.message); }
    }
    renderRefLists();
  });

  // Submit video task
  $('submitVideoBtn').addEventListener('click', async function () {
    var prompt = $('videoPrompt').value.trim();
    if (!prompt) { showToast('请先输入提示词'); return; }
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
      showToast('已加入生成队列');
    } catch (e) {
      showToast(e.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Submit free first-frame image generation
  $('submitImageBtn').addEventListener('click', async function () {
    var prompt = $('imagePrompt').value.trim();
    if (!prompt) { showToast('请先输入首帧图提示词'); return; }
    var btn = $('submitImageBtn');
    btn.disabled = true;
    btn.textContent = '生成中…';
    try {
      var res = await apiFetch('/api/images/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt,
          size: $('imageSize').value,
          count: Number($('imageCount').value) || 1
        })
      });
      (res.images || []).forEach(function (img) {
        if (!state.images.some(function (x) { return x.id === img.id; })) {
          state.images.unshift(img);
        }
      });
      renderImages();
      showToast('首帧图生成成功，可一键填入视频表单');
    } catch (e) {
      showToast(e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ 免费生成首帧图';
    }
  });

  function switchToVideoTab() {
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === 'video');
    });
    $('tabVideo').classList.remove('hidden');
    $('tabImage').classList.add('hidden');
  }

  function renderImages() {
    var grid = $('imageGallery');
    grid.innerHTML = '';
    if (!state.images.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;color:var(--text-3);font-size:12px;text-align:center;padding:16px;">暂无帧图，生成或提取尾帧后会出现在这里</div>';
      return;
    }
    state.images.forEach(function (img) {
      var card = document.createElement('div');
      card.className = 'img-card';
      card.innerHTML =
        '<img src="' + apiUrl('/api/media/image/' + encodeURIComponent(img.id)) + '" alt="" />' +
        '<div class="img-card-actions">' +
          '<button class="btn sm primary" data-act="first" type="button">设为首帧</button>' +
          '<button class="btn sm" data-act="last" type="button">设为尾帧</button>' +
          '<button class="btn sm" data-act="ref" type="button">+参考</button>' +
          '<button class="btn sm danger" data-act="del" type="button">删</button>' +
        '</div>';
      card.querySelector('[data-act="first"]').addEventListener('click', function () {
        state.firstFrame = img.localFilePath;
        setMode('keyframe');
        renderKeyframePreviews();
        switchToVideoTab();
        showToast('已设为视频首帧');
      });
      card.querySelector('[data-act="last"]').addEventListener('click', function () {
        state.lastFrame = img.localFilePath;
        setMode('keyframe');
        renderKeyframePreviews();
        switchToVideoTab();
        showToast('已设为视频尾帧');
      });
      card.querySelector('[data-act="ref"]').addEventListener('click', function () {
        if (state.refImages.length >= 5) { showToast('参考图最多 5 张'); return; }
        state.refImages.push({ path: img.localFilePath, name: img.localFileName });
        setMode('reference');
        renderRefLists();
        switchToVideoTab();
        showToast('已加入参考图列表');
      });
      card.querySelector('[data-act="del"]').addEventListener('click', async function () {
        try {
          await apiFetch('/api/images/' + encodeURIComponent(img.id) + '?removeFile=1', { method: 'DELETE' });
          state.images = state.images.filter(function (x) { return x.id !== img.id; });
          renderImages();
        } catch (e) { showToast(e.message); }
      });
      grid.appendChild(card);
    });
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
    switchToVideoTab();
    showToast('已回填该视频参数，可直接修改或点击生成');
  }

  async function extractTailAndContinue(taskId) {
    try {
      showToast('正在提取尾帧…');
      var res = await apiFetch('/api/tasks/' + encodeURIComponent(taskId) + '/extract-tail', { method: 'POST' });
      if (res.image) {
        if (!state.images.some(function (x) { return x.id === res.image.id; })) {
          state.images.unshift(res.image);
          renderImages();
        }
        state.firstFrame = res.image.localFilePath;
        state.lastFrame = '';
        setMode('keyframe');
        renderKeyframePreviews();
        switchToVideoTab();
        closeLightbox();
        showToast('尾帧已提取并填入首帧，可直接输入下一镜提示词！');
      }
    } catch (e) { showToast(e.message); }
  }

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
  $('lightboxBackdrop').addEventListener('click', function (ev) {
    if (ev.target === $('lightboxBackdrop')) closeLightbox();
  });
  $('lbRegenBtn').addEventListener('click', function () {
    var t = state.tasks.find(function (x) { return x.id === state.lightboxTaskId; });
    if (t) { closeLightbox(); refillFormFromTask(t); }
  });
  $('lbTailBtn').addEventListener('click', function () {
    if (state.lightboxTaskId) void extractTailAndContinue(state.lightboxTaskId);
  });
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

  function upsertTaskLocal(task) {
    var idx = state.tasks.findIndex(function (x) { return x.id === task.id; });
    if (idx >= 0) state.tasks[idx] = task;
    else state.tasks.unshift(task);
  }

  function renderTasks() {
    var activeStatuses = { queued: 1, submitting: 1, polling: 1, downloading: 1 };
    var active = state.tasks.filter(function (t) { return activeStatuses[t.status]; });
    $('activeQueueBlock').classList.toggle('hidden', active.length === 0);
    $('activeQueueCount').textContent = String(active.length);

    var qList = $('activeQueueList');
    qList.innerHTML = '';
    active.forEach(function (t) {
      var card = document.createElement('div');
      card.className = 'queue-card';
      card.innerHTML =
        '<div class="queue-top">' +
          '<div class="queue-prompt"></div>' +
          '<button class="btn sm danger" type="button">取消</button>' +
        '</div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + (t.progress || 5) + '%"></div></div>' +
        '<div class="queue-meta"><span class="stage"></span><span>' + t.model + ' · ' + t.seconds + 's · ' + t.aspectRatio + '</span></div>';
      card.querySelector('.queue-prompt').textContent = t.prompt;
      card.querySelector('.stage').textContent = t.stageText || t.status;
      card.querySelector('button').addEventListener('click', async function () {
        try { await apiFetch('/api/tasks/' + encodeURIComponent(t.id) + '/cancel', { method: 'POST' }); }
        catch (e) { showToast(e.message); }
      });
      qList.appendChild(card);
    });

    // Gallery
    var filter = $('statusFilter').value;
    var keyword = $('searchInput').value.trim().toLowerCase();
    var finished = state.tasks.filter(function (t) {
      if (activeStatuses[t.status]) return false;
      if (filter === 'succeeded' && t.status !== 'succeeded') return false;
      if (filter === 'failed' && t.status !== 'failed' && t.status !== 'canceled') return false;
      if (filter === 'favorite' && !t.favorite) return false;
      if (keyword && (t.prompt || '').toLowerCase().indexOf(keyword) < 0) return false;
      return true;
    });

    $('galleryCount').textContent = String(finished.length);
    var grid = $('galleryGrid');
    grid.innerHTML = '';
    if (!finished.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">还没有已完成的视频。<br/>配置好 Agnes 免费 API Key 后，在左侧输入提示词即可免费生成！</div>';
      return;
    }

    var canFfmpeg = Boolean(state.settings && state.settings.ffmpegAvailable);
    finished.forEach(function (t) {
      var card = document.createElement('div');
      card.className = 'video-card';
      var isOk = t.status === 'succeeded' && t.localFilePath;
      var modeLabel = t.mode === 'keyframe' ? '首尾帧' : (t.mode === 'reference' ? '参考' : '文生');
      var badgeCls = isOk ? 'ok' : 'err';
      var badgeText = isOk ? (t.seconds + 's · ' + t.aspectRatio) : (t.status === 'canceled' ? '已取消' : '失败');

      card.innerHTML =
        '<div class="video-thumb">' +
          (isOk
            ? '<video muted loop preload="metadata" playsinline src="' + apiUrl('/api/media/video/' + encodeURIComponent(t.id)) + '"></video>'
            : '<div class="placeholder">' + (t.status === 'canceled' ? '任务已取消' : '生成失败，可点击重试') + '</div>') +
          '<div class="video-badges">' +
            '<span class="vbadge">' + modeLabel + '</span>' +
            '<span class="vbadge ' + badgeCls + '">' + badgeText + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="video-body">' +
          '<div class="video-prompt"></div>' +
          (t.error ? '<div class="video-err"></div>' : '') +
          '<div class="video-sub"><span>' + fmtTime(t.createdAt) + '</span><span>' + (t.fileSizeBytes ? fmtBytes(t.fileSizeBytes) : t.model) + '</span></div>' +
          '<div class="video-actions"></div>' +
        '</div>';

      card.querySelector('.video-prompt').textContent = t.prompt;
      if (t.error) card.querySelector('.video-err').textContent = t.error;

      if (isOk) {
        var thumb = card.querySelector('.video-thumb');
        var vid = card.querySelector('video');
        thumb.addEventListener('mouseenter', function () { vid.play().catch(function () {}); });
        thumb.addEventListener('mouseleave', function () { vid.pause(); vid.currentTime = 0; });
        thumb.addEventListener('click', function () { openLightbox(t); });
      }

      var acts = card.querySelector('.video-actions');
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

  $('statusFilter').addEventListener('change', renderTasks);
  $('searchInput').addEventListener('input', renderTasks);

  // Settings drawer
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
      keyBadge.textContent = '未配置 Key (点右侧设置)';
      keyBadge.className = 'pill warn';
    }

    $('setRegion').value = s.region;
    $('setCustomBaseUrl').value = s.customBaseUrl || '';
    $('customUrlField').classList.toggle('hidden', s.region !== 'custom');
    $('setOutputDir').value = s.outputDir || '';
    $('setRpmSec').value = String(Math.round((s.rpmIntervalMs || 6000) / 1000));
    $('setPollSec').value = String(Math.round((s.pollIntervalMs || 4000) / 1000));
    $('envKeyHint').textContent = s.hasEnvKeyFallback
      ? '✓ 已检测到环境变量 AGNES_API_KEY（Key 池为空时自动兜底使用）'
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
  }

  function openDrawer() {
    $('drawerBackdrop').classList.add('open');
    $('settingsDrawer').classList.add('open');
  }
  function closeDrawer() {
    $('drawerBackdrop').classList.remove('open');
    $('settingsDrawer').classList.remove('open');
  }
  $('openSettingsBtn').addEventListener('click', openDrawer);
  $('closeSettingsBtn').addEventListener('click', closeDrawer);
  $('drawerBackdrop').addEventListener('click', closeDrawer);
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
    } catch (e) {
      resEl.textContent = '✗ ' + e.message;
    }
  });

  $('saveSettingsBtn').addEventListener('click', async function () {
    try {
      var res = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          region: $('setRegion').value,
          customBaseUrl: $('setCustomBaseUrl').value.trim(),
          outputDir: $('setOutputDir').value.trim(),
          rpmIntervalMs: Math.max(0, Number($('setRpmSec').value) || 0) * 1000,
          pollIntervalMs: Math.max(1, Number($('setPollSec').value) || 4) * 1000
        })
      });
      state.settings = res.settings;
      renderSettings();
      showToast('设置已保存');
      closeDrawer();
    } catch (e) { showToast(e.message); }
  });

  // SSE subscription
  function connectSse() {
    var es = new EventSource(apiUrl('/api/events'));
    es.addEventListener('task:updated', function (ev) {
      try {
        upsertTaskLocal(JSON.parse(ev.data));
        renderTasks();
      } catch {}
    });
    es.addEventListener('task:deleted', function (ev) {
      try {
        var d = JSON.parse(ev.data);
        state.tasks = state.tasks.filter(function (x) { return x.id !== d.id; });
        renderTasks();
      } catch {}
    });
    es.addEventListener('image:created', function (ev) {
      try {
        var img = JSON.parse(ev.data);
        if (!state.images.some(function (x) { return x.id === img.id; })) {
          state.images.unshift(img);
          renderImages();
        }
      } catch {}
    });
    es.addEventListener('image:deleted', function (ev) {
      try {
        var d = JSON.parse(ev.data);
        state.images = state.images.filter(function (x) { return x.id !== d.id; });
        renderImages();
      } catch {}
    });
    es.addEventListener('settings:updated', function (ev) {
      try {
        state.settings = JSON.parse(ev.data);
        renderSettings();
      } catch {}
    });
  }

  async function bootstrap() {
    try {
      var data = await apiFetch('/api/state');
      state.settings = data.settings;
      state.tasks = data.tasks || [];
      state.images = data.images || [];
      renderSettings();
      renderTasks();
      renderImages();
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
