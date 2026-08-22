/**
 * 基于 schema fields 生成随机 Mock 数据
 */

const FIRST_NAMES = ['张', '李', '王', '赵', '刘', '陈', '杨', '黄', '周', '吴']
const LAST_NAMES = ['伟', '芳', '娜', '磊', '洋', '勇', '敏', '杰', '涛', '静']

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function randomString(name) {
  const lower = name.toLowerCase()
  if (lower.includes('name') || lower.includes('姓名')) {
    return FIRST_NAMES[randomInt(0, 9)] + LAST_NAMES[randomInt(0, 9)]
  }
  if (lower.includes('email') || lower.includes('邮箱')) {
    return `user${randomInt(100, 999)}@example.com`
  }
  if (lower.includes('phone') || lower.includes('mobile') || lower.includes('手机') || lower.includes('电话')) {
    return `1${randomInt(30, 99)}${randomInt(1000, 9999)}${randomInt(1000, 9999)}`
  }
  if (lower.includes('url') || lower.includes('link') || lower.includes('地址') || lower.includes('address')) {
    return `https://example.com/${randomInt(1, 999)}`
  }
  if (lower.includes('id')) {
    return String(randomInt(10000, 99999))
  }
  if (lower.includes('title') || lower.includes('标题')) {
    return `标题${randomInt(1, 100)}`
  }
  if (lower.includes('desc') || lower.includes('描述') || lower.includes('remark') || lower.includes('备注')) {
    return `这是一段描述文本${randomInt(1, 100)}`
  }
  if (lower.includes('time') || lower.includes('date') || lower.includes('日期') || lower.includes('时间')) {
    const d = new Date(Date.now() - randomInt(0, 30 * 86400000))
    return d.toISOString().slice(0, 19).replace('T', ' ')
  }
  if (lower.includes('code') || lower.includes('编码')) {
    return `CODE${randomInt(1000, 9999)}`
  }
  if (lower.includes('status') || lower.includes('状态')) {
    return ['active', 'inactive', 'pending'][randomInt(0, 2)]
  }
  if (lower.includes('type') || lower.includes('类型')) {
    return `type_${randomInt(1, 5)}`
  }
  return `mock_${randomInt(100, 999)}`
}

function randomNumber(name) {
  const lower = name.toLowerCase()
  if (lower.includes('price') || lower.includes('价格') || lower.includes('amount') || lower.includes('金额')) {
    return +(Math.random() * 1000).toFixed(2)
  }
  if (lower.includes('count') || lower.includes('数量') || lower.includes('total') || lower.includes('num')) {
    return randomInt(1, 100)
  }
  if (lower.includes('age') || lower.includes('年龄')) {
    return randomInt(18, 65)
  }
  if (lower.includes('page') || lower.includes('页')) {
    return randomInt(1, 10)
  }
  if (lower.includes('size')) {
    return [10, 20, 50][randomInt(0, 2)]
  }
  return randomInt(0, 1000)
}

function mockField(field) {
  const type = (field.type || 'string').toLowerCase()

  if (type === 'boolean' || type === 'bool') return Math.random() > 0.5
  if (type === 'integer' || type === 'int' || type === 'int32' || type === 'int64') return randomNumber(field.name)
  if (type === 'number' || type === 'float' || type === 'double') return +(Math.random() * 100).toFixed(2)

  if (type.startsWith('array')) {
    if (field.children?.length) {
      return [mockFields(field.children), mockFields(field.children)]
    }
    // 元素是基础类型时 children 为空（如 array<string>），
    // 从类型名里取出元素类型造两个值，否则只能给个空数组
    const inner = type.match(/^array<(.+)>$/)?.[1]
    if (inner && inner !== 'any' && inner !== 'object') {
      const item = { name: field.name, type: inner }
      return [mockField(item), mockField(item)]
    }
    return []
  }

  if (type === 'object' || field.children?.length) {
    return mockFields(field.children || [])
  }

  return randomString(field.name)
}

function mockFields(fields) {
  const obj = {}
  for (const f of fields) {
    obj[f.name] = mockField(f)
  }
  return obj
}

/**
 * 根据接口的 fields 生成 Mock JSON
 */
export function generateMock(fields) {
  if (!fields || !fields.length) return {}
  return mockFields(fields)
}
