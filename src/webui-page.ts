import { WEBUI_MARKUP } from './webui-markup.js'
import { WEBUI_SCRIPT } from './webui-script.js'
import { WEBUI_STYLES } from './webui-styles.js'

export function renderWebUiHtml(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Agnes 免费视频与生图工作台</title>
<style>${WEBUI_STYLES}</style>
</head>
<body>${WEBUI_MARKUP}
<script>
${WEBUI_SCRIPT}
</script>
</body>
</html>`
}
