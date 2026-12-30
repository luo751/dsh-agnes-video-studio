export const WEBUI_MARKUP = `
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

    <div class="grid-2">
      <div class="field">
        <label>队列满载抢位重试次数 <span class="hint">1–60</span></label>
        <input type="number" id="setQueueFullRetries" min="1" max="60" value="20" />
      </div>
      <div class="field">
        <label>生图最大并发数 <span class="hint">1–6</span></label>
        <input type="number" id="setImageMaxConcurrency" min="1" max="6" value="2" />
      </div>
    </div>

    <div class="field">
      <label>本地缓存维护 <span class="hint">仅清理未被引用的上传/临时帧，绝不删角色立绘</span></label>
      <div style="display:flex;align-items:center;gap:8px;">
        <button class="btn sm" id="cleanupCacheBtn" type="button">🧹 清理未引用缓存</button>
        <span class="hint" id="cleanupCacheResult"></span>
      </div>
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
`
