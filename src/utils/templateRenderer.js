/**
 * 从接口路径自动生成 camelCase 函数名
 * 取最后 2 段有效路径，忽略 {pathParam}、api、v1/v2 等
 */
export function pathToFnName(path) {
  const segs = path
    .split('/')
    .filter(s => s && !/^\{.+\}$/.test(s))
    .filter(s => !/^(api|v\d+)$/i.test(s))
  const tail = segs.slice(-2)
  const raw = tail.join('-')
  return (
    raw
      .replace(/[-_.]([a-zA-Z0-9])/g, (_, c) => c.toUpperCase())
      .replace(/^[A-Z]/, c => c.toLowerCase()) || 'unknownApi'
  )
}

/**
 * 根据模板配置和接口信息生成代码字符串
 * 支持以下占位符：
 *   {{summary}}  接口说明
 *   {{fnName}}   自动生成的函数名
 *   {{path}}     接口路径
 *   {{method}}   小写请求方法
 *   {{METHOD}}   大写请求方法
 *   {{baseVar}}  配置的 Base URL 变量名
 *   {{params}}   函数参数名：data / params / 空
 *   {{body}}     请求体字段行：data, / params, / 空
 */
export function renderApiCode(tpl, iface) {
  const method = iface.method.toLowerCase()
  const hasBody = ['post', 'put', 'patch'].includes(method) && iface.requestBody
  const hasQuery = !hasBody && iface.requestBody

  const params = hasBody ? 'data' : hasQuery ? 'params' : ''
  const body   = hasBody ? 'data,' : hasQuery ? 'params,' : ''

  let result = tpl.template
    .replace(/\{\{summary\}\}/g,  iface.summary || '')
    .replace(/\{\{path\}\}/g,     iface.path)
    .replace(/\{\{method\}\}/g,   method)
    .replace(/\{\{METHOD\}\}/g,   iface.method.toUpperCase())
    .replace(/\{\{fnName\}\}/g,   pathToFnName(iface.path))
    .replace(/\{\{baseVar\}\}/g,  tpl.baseVar || 'baseUrl')
    .replace(/\{\{params\}\}/g,   params)
    .replace(/\{\{body\}\}/g,     body)

  // 当 body 为空时，清除只剩空白的行（避免多余空行）
  if (!body) {
    result = result.replace(/\n[ \t]+\n/g, '\n')
  }

  return result.trim()
}

/** 用于配置弹窗预览的示例接口 */
export const SAMPLE_IFACE = {
  method: 'POST',
  path: '/api/order/submit-after-sale',
  summary: '申请售后',
  requestBody: { json: { orderId: '' } },
}
