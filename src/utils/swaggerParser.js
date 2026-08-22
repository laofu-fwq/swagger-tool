/**
 * 解析 Swagger / OpenAPI JSON，输出标准化结构
 */
export function parseSwaggerData(raw) {
  if (!raw) return null
  const isV3 = raw.openapi && raw.openapi.startsWith('3')
  return {
    title: raw.info?.title || '未知系统',
    version: raw.info?.version || '',
    description: raw.info?.description || '',
    basePath: isV3 ? (raw.servers?.[0]?.url || '') : (raw.basePath || ''),
    tags: parseTags(raw),
    interfaces: parseInterfaces(raw, isV3),
  }
}

function parseTags(raw) {
  const tags = raw.tags || []
  return tags.map((t) => ({ name: t.name, description: t.description || '' }))
}

function parseInterfaces(raw, isV3) {
  const paths = raw.paths || {}
  const interfaces = []
  const definitions = isV3
    ? (raw.components?.schemas || {})
    : (raw.definitions || {})

  for (const [path, methods] of Object.entries(paths)) {
    for (const [method, op] of Object.entries(methods)) {
      if (['get', 'post', 'put', 'delete', 'patch'].includes(method)) {
        interfaces.push({
          id: `${method}-${path}`,
          method: method.toUpperCase(),
          path,
          summary: op.summary || op.operationId || path,
          description: op.description || '',
          tags: op.tags || [],
          deprecated: op.deprecated || false,
          requestBody: parseRequestBody(op, isV3, definitions, raw),
          responses: parseResponses(op, isV3, definitions, raw),
        })
      }
    }
  }
  return interfaces
}

function parseRequestBody(op, isV3, definitions, raw) {
  if (isV3) {
    const content = op.requestBody?.content
    if (!content) {
      // query/path params
      const params = (op.parameters || []).filter(
        (p) => p.in === 'query' || p.in === 'path'
      )
      if (!params.length) return null
      const fields = params.map((p) => ({
        name: p.name,
        type: p.schema?.type || 'string',
        required: p.required || false,
        description: p.description || '',
        in: p.in,
        example: p.example ?? p.schema?.example ?? '',
      }))
      return { fields, json: buildJsonTemplate(fields) }
    }
    const schema =
      content['application/json']?.schema ||
      content['*/*']?.schema ||
      Object.values(content)[0]?.schema
    if (!schema) return null
    const fields = resolveSchemaFields(schema, definitions, raw, 0)
    return { fields, json: buildJsonFromSchema(schema, definitions, raw) }
  } else {
    const bodyParam = (op.parameters || []).find((p) => p.in === 'body')
    const queryParams = (op.parameters || []).filter(
      (p) => p.in === 'query' || p.in === 'path'
    )
    if (bodyParam?.schema) {
      const fields = resolveSchemaFields(bodyParam.schema, definitions, raw, 0)
      return { fields, json: buildJsonFromSchema(bodyParam.schema, definitions, raw) }
    }
    if (queryParams.length) {
      const fields = queryParams.map((p) => ({
        name: p.name,
        type: p.type || 'string',
        required: p.required || false,
        description: p.description || '',
        in: p.in,
        example: p.example ?? '',
      }))
      return { fields, json: buildJsonTemplate(fields) }
    }
    return null
  }
}

function parseResponses(op, isV3, definitions, raw) {
  const resp200 =
    op.responses?.['200'] || op.responses?.['201'] || Object.values(op.responses || {})[0]
  if (!resp200) return null
  let schema
  if (isV3) {
    const content = resp200.content
    schema =
      content?.['application/json']?.schema ||
      content?.['*/*']?.schema ||
      (content ? Object.values(content)[0]?.schema : null)
  } else {
    schema = resp200.schema
  }
  if (!schema) return { fields: [], json: '{}' }
  const fields = resolveSchemaFields(schema, definitions, raw, 0)
  return { fields, json: buildJsonFromSchema(schema, definitions, raw) }
}

function resolveRef(ref, definitions, raw) {
  if (!ref) return null
  const parts = ref.replace(/^#\//, '').split('/')
  let obj = raw
  for (const p of parts) {
    obj = obj?.[p]
    if (!obj) return null
  }
  return obj
}

function resolveSchemaFields(schema, definitions, raw, depth) {
  if (depth > 5) return []
  if (!schema) return []

  if (schema.$ref) {
    const resolved = resolveRef(schema.$ref, definitions, raw)
    return resolveSchemaFields(resolved, definitions, raw, depth)
  }

  if (schema.allOf) {
    return schema.allOf.flatMap((s) => resolveSchemaFields(s, definitions, raw, depth))
  }

  const props = schema.properties || {}
  const required = schema.required || []
  return Object.entries(props).map(([name, prop]) => {
    const resolvedProp = prop.$ref
      ? resolveRef(prop.$ref, definitions, raw)
      : prop
    return {
      name,
      type: getFieldType(resolvedProp),
      required: required.includes(name),
      description: resolvedProp?.description || '',
      example: resolvedProp?.example ?? '',
      children:
        resolvedProp?.type === 'object' || resolvedProp?.properties
          ? resolveSchemaFields(resolvedProp, definitions, raw, depth + 1)
          : resolvedProp?.type === 'array'
          ? resolveSchemaFields(resolvedProp?.items, definitions, raw, depth + 1)
          : [],
    }
  })
}

function getFieldType(prop) {
  if (!prop) return 'any'
  if (prop.$ref) return prop.$ref.split('/').pop()
  if (prop.type === 'array') {
    const itemType = prop.items?.$ref
      ? prop.items.$ref.split('/').pop()
      : prop.items?.type || 'any'
    return `array<${itemType}>`
  }
  return prop.type || 'object'
}

function buildJsonFromSchema(schema, definitions, raw, depth = 0) {
  if (depth > 5) return null
  if (!schema) return null
  if (schema.$ref) {
    const resolved = resolveRef(schema.$ref, definitions, raw)
    return buildJsonFromSchema(resolved, definitions, raw, depth)
  }
  if (schema.allOf) {
    return schema.allOf.reduce((acc, s) => {
      return Object.assign(acc, buildJsonFromSchema(s, definitions, raw, depth) || {})
    }, {})
  }
  if (schema.type === 'array') {
    return [buildJsonFromSchema(schema.items, definitions, raw, depth + 1)]
  }

  // 基础类型（string / integer / boolean / enum ...）没有 properties，
  // 不在这里拦住就会掉进下面的对象分支，最终返回一个空的 {}。
  // 典型表现：array<string> 被渲染成 [{}] 而不是 [""]
  if (!schema.properties) {
    if (schema.example !== undefined) return schema.example
    if (schema.default !== undefined) return schema.default
    if (schema.enum?.length) return schema.enum[0]
    if (schema.type && schema.type !== 'object') return getDefaultValue(schema.type)
  }

  const props = schema.properties || {}
  const result = {}
  for (const [key, prop] of Object.entries(props)) {
    const resolvedProp = prop.$ref ? resolveRef(prop.$ref, definitions, raw) : prop
    if (resolvedProp?.example !== undefined) {
      result[key] = resolvedProp.example
    } else if (resolvedProp?.type === 'object' || resolvedProp?.properties) {
      result[key] = buildJsonFromSchema(resolvedProp, definitions, raw, depth + 1)
    } else if (resolvedProp?.type === 'array') {
      result[key] = [buildJsonFromSchema(resolvedProp.items, definitions, raw, depth + 1)]
    } else {
      result[key] = getDefaultValue(resolvedProp?.type)
    }
  }
  return result
}

function buildJsonTemplate(fields) {
  const obj = {}
  for (const f of fields) {
    obj[f.name] = f.example !== '' ? f.example : getDefaultValue(f.type)
  }
  return obj
}

function getDefaultValue(type) {
  switch (type) {
    case 'integer':
    case 'number': return 0
    case 'boolean': return false
    case 'array': return []
    case 'object': return {}
    default: return ''
  }
}

/**
 * 生成带中文注释的 JSON 字符串（伪 JSON，用于展示）
 * 复制纯净内容请用 JSON.stringify
 */
export function buildCommentedJson(fields, jsonObj, indentLevel = 0) {
  if (jsonObj === null || jsonObj === undefined) return '{}'
  // 基础类型直接序列化。注意不能用 !jsonObj 判空——'' / 0 / false 都是合法值，
  // 否则 array<string> 的元素 "" 会被当成空值渲染成 {}
  if (typeof jsonObj !== 'object') return JSON.stringify(jsonObj)
  if (!fields) return JSON.stringify(jsonObj, null, 2)

  const indent = '  '.repeat(indentLevel)
  const innerIndent = '  '.repeat(indentLevel + 1)
  const fieldMap = buildFieldMap(fields)

  if (Array.isArray(jsonObj)) {
    if (!jsonObj.length) return '[]'
    const item = jsonObj[0]
    const inner = buildCommentedJson(fields, item, indentLevel + 1)
    return `[\n${innerIndent}${inner}\n${indent}]`
  }

  const entries = Object.entries(jsonObj)
  if (!entries.length) return '{}'

  const lines = entries.map(([key, val]) => {
    const fieldInfo = fieldMap[key]
    const comment = fieldInfo?.description ? ` // ${fieldInfo.description}` : ''
    const childFields = fieldInfo?.children || []

    let valStr
    if (Array.isArray(val)) {
      if (!val.length) {
        valStr = '[]'
      } else {
        const itemStr = buildCommentedJson(childFields, val[0], indentLevel + 2)
        const arrIndent = '  '.repeat(indentLevel + 2)
        const arrClose = '  '.repeat(indentLevel + 1)
        valStr = `[\n${arrIndent}${itemStr}\n${arrClose}]`
      }
    } else if (val !== null && typeof val === 'object') {
      valStr = buildCommentedJson(childFields, val, indentLevel + 1)
    } else {
      valStr = JSON.stringify(val)
    }

    // 正文和注释分开返回：逗号必须加在注释之前，
    // 否则 join(',\n') 会拼成 `"a": "" // 说明,`，逗号跑进注释里
    return { body: `${innerIndent}"${key}": ${valStr}`, comment }
  })

  const rendered = lines.map(
    (l, i) => `${l.body}${i < lines.length - 1 ? ',' : ''}${l.comment}`
  )
  return `{\n${rendered.join('\n')}\n${indent}}`
}

function buildFieldMap(fields) {
  const map = {}
  for (const f of fields || []) {
    map[f.name] = f
  }
  return map
}
