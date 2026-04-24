/**
 * 接口变更对比工具
 * 对比刷新前后的接口列表，生成变更摘要
 */

// 为单个接口生成字段签名（用于检测字段级变更）
function fieldSignature(fields) {
  if (!fields || !fields.length) return ''
  return fields
    .map(f => `${f.name}:${f.type}:${f.required}`)
    .sort()
    .join('|')
}

// 生成接口指纹
function ifaceFingerprint(iface) {
  return {
    summary: iface.summary || '',
    deprecated: iface.deprecated || false,
    reqSig: fieldSignature(iface.requestBody?.fields),
    resSig: fieldSignature(iface.responses?.fields),
  }
}

// 对比两个指纹，返回变更描述数组
function diffFingerprint(oldFp, newFp) {
  const changes = []
  if (oldFp.summary !== newFp.summary) {
    changes.push(`summary: "${oldFp.summary}" → "${newFp.summary}"`)
  }
  if (oldFp.deprecated !== newFp.deprecated) {
    changes.push(newFp.deprecated ? '标记为已废弃' : '取消废弃标记')
  }
  if (oldFp.reqSig !== newFp.reqSig) {
    changes.push('入参字段变更')
  }
  if (oldFp.resSig !== newFp.resSig) {
    changes.push('出参字段变更')
  }
  return changes
}

/**
 * 对比新旧接口列表
 * @param {Array} oldList - 旧接口列表
 * @param {Array} newList - 新接口列表
 * @returns {{ added: Array, removed: Array, modified: Array, unchanged: number }}
 */
export function diffInterfaces(oldList, newList) {
  if (!oldList || !newList) return null

  const oldMap = new Map()
  for (const iface of oldList) {
    oldMap.set(`${iface.method}:${iface.path}`, iface)
  }

  const added = []
  const modified = []
  let unchanged = 0

  for (const iface of newList) {
    const key = `${iface.method}:${iface.path}`
    const old = oldMap.get(key)
    if (!old) {
      added.push({ method: iface.method, path: iface.path, summary: iface.summary })
    } else {
      const changes = diffFingerprint(ifaceFingerprint(old), ifaceFingerprint(iface))
      if (changes.length) {
        modified.push({ method: iface.method, path: iface.path, summary: iface.summary, changes })
      } else {
        unchanged++
      }
      oldMap.delete(key)
    }
  }

  const removed = []
  for (const [, iface] of oldMap) {
    removed.push({ method: iface.method, path: iface.path, summary: iface.summary })
  }

  return { added, removed, modified, unchanged }
}

/**
 * 判断是否有变更
 */
export function hasChanges(diff) {
  if (!diff) return false
  return diff.added.length > 0 || diff.removed.length > 0 || diff.modified.length > 0
}
