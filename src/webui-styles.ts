export const WEBUI_STYLES = `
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
`
