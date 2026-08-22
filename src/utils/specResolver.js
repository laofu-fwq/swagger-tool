// 把用户粘贴的地址解析成真正的 Swagger/OpenAPI 文档地址。
//
// 支持两种输入：
//   1. JSON 地址（.../v1/swagger.json、.../v3/api-docs）→ 原样使用
//   2. Swagger UI 页面地址（.../swagger/index.html）→ 抓页面，解析出页面里声明的 spec 地址
//
// 注意：HTML 页和 JSON 的对应关系没有通用命名规律（Swashbuckle 是 {doc}/swagger.json，
// springdoc 是 /v3/api-docs，FastAPI 是 /openapi.json，且都可配置），所以这里只解析页面里
// 显式声明的地址，不做路径猜测。

/** 补全协议，用户可能只粘了 example.com/swagger/index.html */
function normalize(input) {
  const s = String(input || '').trim()
  if (!s) throw new Error('请输入地址')
  return /^https?:\/\//i.test(s) ? s : `https://${s}`
}

function tryParseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** 相对地址（如 "v1/swagger.json"）按页面地址解析成绝对地址 */
function toAbsolute(raw, baseUrl) {
  try {
    return new URL(raw, baseUrl).href
  } catch {
    return null
  }
}

/**
 * 从 Swagger UI 页面（或它的 swagger-initializer.js）里抽出声明的 spec 地址。
 * 返回 [{ url, name }]，url 已是绝对地址。
 */
function extractCandidates(text, baseUrl) {
  const out = []
  const seen = new Set()
  const push = (raw, name) => {
    const abs = toAbsolute(raw, baseUrl)
    // validator 是 swagger-ui 的校验服务地址，不是文档本身
    if (!abs || seen.has(abs) || abs.includes('validator')) return
    seen.add(abs)
    out.push({ url: abs, name: name || abs })
  }

  // 多文档形态（Swashbuckle 默认）：  "urls":[{"url":"v1/swagger.json","name":"XXX v1"}]
  for (const m of text.matchAll(/["']?urls["']?\s*:\s*(\[[\s\S]*?\])/g)) {
    const arr = tryParseJson(m[1])
    if (Array.isArray(arr)) arr.forEach((i) => i?.url && push(i.url, i.name))
  }
  if (out.length) return out

  // 单文档形态：  url: "xxx/swagger.json"
  // 只在多文档形态没命中时才扫，否则会把 urls 数组里的项重复匹配出来。
  // 小写 url 开头，避免误伤 configUrl / validatorUrl / oauth2RedirectUrl。
  for (const m of text.matchAll(/["']?url["']?\s*:\s*["']([^"']+)["']/g)) {
    push(m[1])
  }
  return out
}

/** swagger-ui 4+ 把配置从 index.html 拆到了同目录的 swagger-initializer.js */
function findInitializerUrl(html, baseUrl) {
  const m = html.match(/<script[^>]+src=["']([^"']*swagger-initializer\.js[^"']*)["']/i)
  return m ? toAbsolute(m[1], baseUrl) : null
}

/**
 * @param {string} input 用户粘贴的地址，HTML 页或 JSON 均可
 * @returns {Promise<{ input, specUrl, docsUrl, raw, candidates }>}
 *   specUrl    真正的文档 JSON 地址（用于后续刷新）
 *   docsUrl    Swagger UI 网页地址，输入是 JSON 时为空
 *   raw        输入本身就是 JSON 时顺带带回已下载的内容，省一次请求
 *   candidates 页面里声明的全部文档，>1 时需要让用户选
 */
export async function resolveSpecUrl(input) {
  const url = normalize(input)

  const res = await fetch(url)
  if (!res.ok) throw new Error(`请求失败: ${res.status}`)

  const contentType = (res.headers.get('content-type') || '').toLowerCase()
  const body = await res.text()

  // 先按 JSON 试。有些服务把 JSON 标成 text/plain，所以不只信 Content-Type，
  // 只要不是 HTML 就尝试解析一次。
  if (!contentType.includes('html')) {
    const raw = tryParseJson(body)
    if (raw) return { input, specUrl: url, docsUrl: '', raw, candidates: [] }
  }

  let candidates = extractCandidates(body, url)

  if (!candidates.length) {
    const initUrl = findInitializerUrl(body, url)
    if (initUrl) {
      const initRes = await fetch(initUrl).catch(() => null)
      if (initRes?.ok) candidates = extractCandidates(await initRes.text(), url)
    }
  }

  if (!candidates.length) {
    throw new Error('未能从该页面解析出文档地址，请直接填写 swagger.json 的地址')
  }

  return { input, specUrl: candidates[0].url, docsUrl: url, raw: null, candidates }
}
