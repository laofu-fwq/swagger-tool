import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { openDB } from 'idb'
import { parseSwaggerData } from '../utils/swaggerParser'
import { diffInterfaces, hasChanges } from '../utils/diffUtil'

const STORAGE_KEY = 'swagger_sources'
const DB_NAME = 'swagger-tool'
const DB_STORE = 'source-data'
const DB_VERSION = 1

// ── IndexedDB 初始化（懒加载，首次调用时创建）──────────────────────────
let _db = null
async function getDB() {
  if (_db) return _db
  _db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE)
      }
    },
  })
  return _db
}

async function idbSave(id, data) {
  if (!data) return
  try {
    const db = await getDB()
    await db.put(DB_STORE, data, id)
  } catch (e) {
    console.warn('[swagger] IndexedDB 写入失败', e)
  }
}

async function idbLoad(id) {
  try {
    const db = await getDB()
    return (await db.get(DB_STORE, id)) ?? null
  } catch {
    return null
  }
}

async function idbDelete(id) {
  try {
    const db = await getDB()
    await db.delete(DB_STORE, id)
  } catch {}
}

// ── localStorage 只存轻量元数据（id / name / url / docsUrl / updatedAt / error）──
// url 是文档 JSON 地址（刷新用），docsUrl 是 Swagger UI 网页地址（跳浏览器用），二者都可能为空
function saveMeta(sources) {
  const meta = sources.map(({ id, name, url, docsUrl, updatedAt, error }) => ({
    id, name, url, docsUrl: docsUrl ?? '', updatedAt: updatedAt ?? null, error: error ?? null,
  }))
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meta))
  } catch (e) {
    console.warn('[swagger] localStorage 写入失败', e)
  }
}

function loadMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export const useSwaggerStore = defineStore('swagger', () => {
  // 启动时先从 localStorage 恢复元数据，data 字段暂为 null，
  // 再在后台异步从 IndexedDB 填充（见 restoreDataFromIDB）
  const meta = loadMeta()
  const sources = ref(
    // docsUrl 是后加的字段，老数据里没有，这里补默认值免得模板里到处判空
    meta.map((m) => ({ ...m, docsUrl: m.docsUrl ?? '', loading: false, error: m.error ?? null, data: null }))
  )
  const layout = ref(localStorage.getItem('swagger_layout') || 'grid-3')
  // 变更记录：key 为 sourceId，value 为 diff 结果 + 时间
  const changelogs = ref({})

  // 异步从 IndexedDB 恢复所有 source.data
  async function restoreDataFromIDB() {
    for (const source of sources.value) {
      const data = await idbLoad(source.id)
      if (data) source.data = data
    }
  }
  restoreDataFromIDB()

  // 只监听元数据字段，避免 data 大对象触发 localStorage 写入
  watch(
    () => sources.value.map(({ id, name, url, docsUrl, updatedAt, error }) => ({
      id, name, url, docsUrl, updatedAt, error,
    })),
    () => saveMeta(sources.value),
    { deep: true }
  )
  watch(layout, (val) => localStorage.setItem('swagger_layout', val))

  async function addSource({ name, url, docsUrl, jsonData }) {
    const id = Date.now().toString()
    const source = {
      id, name, url: url || '', docsUrl: docsUrl || '',
      updatedAt: null, loading: false, error: null, data: null,
    }
    sources.value.push(source)
    await refreshSource(id, jsonData)
    return id
  }

  async function refreshSource(id, jsonData = null) {
    const source = sources.value.find((s) => s.id === id)
    if (!source) return

    // 文件导入且没有提供新数据 → 不做任何操作，由调用方提示
    if (!jsonData && !source.url) {
      return { isFileSource: true }
    }

    source.loading = true
    source.error = null
    try {
      let raw = jsonData
      if (!raw && source.url) {
        const res = await fetch(source.url)
        if (!res.ok) throw new Error(`请求失败: ${res.status}`)
        raw = await res.json()
      }
      if (raw) {
        const parsed = parseSwaggerData(raw)
        // 刷新前对比变更
        if (source.data?.interfaces && parsed?.interfaces) {
          const diff = diffInterfaces(source.data.interfaces, parsed.interfaces)
          if (hasChanges(diff)) {
            changelogs.value[id] = { ...diff, time: new Date().toISOString() }
          }
        }
        source.data = parsed
        source.updatedAt = new Date().toISOString()
        await idbSave(id, parsed)
      }
    } catch (e) {
      source.error = e.message || '加载失败'
    } finally {
      source.loading = false
    }
  }

  async function refreshAll() {
    // 只刷新有 URL 的数据源，文件导入的跳过
    await Promise.all(
      sources.value.filter((s) => s.url).map((s) => refreshSource(s.id))
    )
  }

  function updateSource(id, patch) {
    const source = sources.value.find((s) => s.id === id)
    if (!source) return
    Object.assign(source, patch)
    saveMeta(sources.value)
  }

  function deleteSource(id) {
    sources.value = sources.value.filter((s) => s.id !== id)
    idbDelete(id)
    saveMeta(sources.value)
  }

  function reorderSources(newList) {
    sources.value = newList
    saveMeta(sources.value)
  }

  function dismissChangelog(id) {
    delete changelogs.value[id]
  }

  return {
    sources,
    layout,
    changelogs,
    addSource,
    refreshSource,
    refreshAll,
    updateSource,
    deleteSource,
    reorderSources,
    dismissChangelog,
  }
})
