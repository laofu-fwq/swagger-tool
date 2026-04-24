<template>
  <div class="detail-page">
    <!-- 顶部导航 -->
    <div class="detail-header">
      <button class="back-btn" @click="router.back()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>

      <div class="header-divider"></div>

      <div class="detail-title">
        <span class="detail-name">{{ source?.name }}</span>
        <el-tag v-if="source?.data?.version" size="small" type="info" class="version-tag">
          v{{ source.data.version }}
        </el-tag>
        <span v-if="source?.data?.description" class="detail-desc">
          {{ source.data.description }}
        </span>
      </div>
      <div class="detail-actions">
        <div class="search-wrap">
          <el-input
            ref="searchInputRef"
            v-model="searchText"
            placeholder="搜索接口..."
            clearable
            @input="filterInterfaces"
            @clear="filterInterfaces"
            class="search-input"
          >
            <template #prefix><el-icon><Search /></el-icon></template>
            <template #suffix>
              <kbd class="search-kbd" v-if="!searchText">/</kbd>
            </template>
          </el-input>
        </div>
        <el-divider direction="vertical" />
        <el-tooltip :content="isDark ? '切换亮色' : '切换暗色'" placement="bottom">
          <button class="expand-text-btn" @click="toggleDark">
            <el-icon :size="16">
              <component :is="isDark ? Sunny : Moon" />
            </el-icon>
            <span>{{ isDark ? '亮色' : '暗色' }}</span>
          </button>
        </el-tooltip>
        <button
          v-if="currentChangelog"
          class="changelog-btn"
          @click="showChangelog = true"
        >
          <el-icon :size="16"><Bell /></el-icon>
          <span>变更</span>
          <span class="changelog-badge">
            {{ currentChangelog.added.length + currentChangelog.removed.length + currentChangelog.modified.length }}
          </span>
        </button>
        <el-tooltip
          :content="!source?.url ? '文件导入，无法刷新' : '刷新数据'"
          placement="bottom"
          :show-after="300"
        >
          <button
            class="refresh-btn"
            :disabled="source?.loading || !source?.url"
            @click="handleRefresh"
          >
            <el-icon :size="16" :class="{ 'is-loading': source?.loading }"><Refresh /></el-icon>
            <span>刷新</span>
          </button>
        </el-tooltip>
      </div>
    </div>

    <!-- 内容区 -->
    <div class="detail-content" v-if="source?.data">
      <!-- 左侧分组 -->
      <div class="detail-sidebar">
        <div class="sidebar-header">接口分组</div>
        <div
          class="sidebar-item"
          :class="{ active: activeTag === '__all__' }"
          @click="handleTagSelect('__all__')"
        >
          <div class="sidebar-item__label">
            <span class="sidebar-item__name">全部接口</span>
          </div>
          <span class="sidebar-item__count">{{ filteredInterfaces.length }}</span>
        </div>

        <div
          v-if="favoriteCount > 0"
          class="sidebar-item"
          :class="{ active: activeTag === '__favorites__' }"
          @click="handleTagSelect('__favorites__')"
        >
          <div class="sidebar-item__label">
            <span class="sidebar-item__name"><el-icon style="margin-right:4px;color:var(--color-warning);vertical-align:-2px"><StarFilled /></el-icon>收藏</span>
          </div>
          <span class="sidebar-item__count">{{ favoriteCount }}</span>
        </div>

        <div
          v-for="tag in source.data.tags"
          :key="tag.name"
          class="sidebar-item"
          :class="{ active: activeTag === tag.name }"
          @click="handleTagSelect(tag.name)"
        >
          <div class="sidebar-item__label">
            <span class="sidebar-item__name" :title="tag.name">{{ tag.name }}</span>
            <span v-if="tag.description" class="sidebar-item__desc" :title="tag.description">
              {{ tag.description }}
            </span>
          </div>
          <span class="sidebar-item__count">{{ getTagCount(tag.name) }}</span>
        </div>

        <div
          v-if="untaggedCount"
          class="sidebar-item"
          :class="{ active: activeTag === '__untagged__' }"
          @click="handleTagSelect('__untagged__')"
        >
          <div class="sidebar-item__label">
            <span class="sidebar-item__name">未分组</span>
          </div>
          <span class="sidebar-item__count">{{ untaggedCount }}</span>
        </div>
      </div>

      <!-- 接口列表 -->
      <div class="detail-main" ref="mainRef" @scroll="onMainScroll">
        <div v-if="displayedInterfaces.length === 0" class="empty-tip">
          <el-empty description="暂无接口" />
        </div>

        <div
          v-for="iface in displayedInterfaces"
          :key="iface.id"
          class="interface-card"
          :class="{ 'is-expanded': expandedIds.has(iface.id) }"
          :data-iface-id="iface.id"
          :data-iface-tags="(iface.tags || []).join(',')"
        >
          <!-- 接口头部 -->
          <div class="iface-header" @click="toggleExpand(iface.id)">
            <div class="iface-left">
              <span :class="['method-badge', `method-${iface.method.toLowerCase()}`]">
                {{ iface.method }}
              </span>
              <span class="iface-path">{{ iface.path }}</span>
              <span class="iface-summary" v-if="iface.summary">{{ iface.summary }}</span>
              <span v-if="iface.deprecated" class="deprecated-tag">已废弃</span>
            </div>
            <div class="iface-right">
              <button
                class="fav-btn"
                :class="{ 'is-fav': isFav(iface) }"
                @click.stop="toggleFav(iface)"
                :title="isFav(iface) ? '取消收藏' : '收藏'"
              >
                <el-icon>
                  <StarFilled v-if="isFav(iface)" />
                  <Star v-else />
                </el-icon>
              </button>
              <button
                class="curl-btn"
                @click.stop="copyCurl(iface)"
                title="复制接口路径"
              >
                <el-icon><CopyDocument /></el-icon>
                <span>cURL</span>
              </button>

              <!-- 导出代码模板下拉 -->
              <el-dropdown
                trigger="click"
                placement="bottom-end"
                @command="(cmd) => copyTemplate(cmd, iface)"
                @click.stop
              >
                <button class="export-btn" @click.stop>
                  <span>导出代码</span>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <template v-if="templateStore.templates.length">
                      <el-dropdown-item
                        v-for="tpl in templateStore.templates"
                        :key="tpl.id"
                        :command="tpl.id"
                      >
                        {{ tpl.name }}
                      </el-dropdown-item>
                      <el-dropdown-item divided command="__config__">
                        <el-icon><Setting /></el-icon>
                        配置模板...
                      </el-dropdown-item>
                    </template>
                    <template v-else>
                      <el-dropdown-item command="__config__">
                        <el-icon><Setting /></el-icon>
                        配置代码模板...
                      </el-dropdown-item>
                    </template>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>

              <el-icon class="expand-icon" :class="{ expanded: expandedIds.has(iface.id) }">
                <ArrowDown />
              </el-icon>
            </div>
          </div>

          <!-- 展开区域 -->
            <div v-if="expandedIds.has(iface.id)" class="iface-body">
              <div class="param-grid">
                <!-- 入参 -->
                <div class="param-panel param-panel--request">
                  <div class="param-panel__header">
                    <div class="param-panel__title">
                      <span class="panel-dot panel-dot--blue"></span>
                      入参 Request
                    </div>
                    <div class="param-panel__tabs">
                      <button
                        :class="['tab-btn', { active: getParamTab(iface.id, 'req') === 'json' }]"
                        @click="setParamTab(iface.id, 'req', 'json')"
                      >JSON</button>
                      <button
                        :class="['tab-btn', { active: getParamTab(iface.id, 'req') === 'table' }]"
                        @click="setParamTab(iface.id, 'req', 'table')"
                      >字段</button>
                      <button
                        v-if="iface.requestBody"
                        :class="['tab-btn', { active: getParamTab(iface.id, 'req') === 'mock' }]"
                        @click="setParamTab(iface.id, 'req', 'mock')"
                      >Mock</button>
                    </div>
                  </div>

                  <div v-if="!iface.requestBody" class="no-param">
                    <el-icon><InfoFilled /></el-icon> 无入参
                  </div>
                  <template v-else>
                    <div
                      v-show="getParamTab(iface.id, 'req') === 'json'"
                      class="json-preview"
                      :ref="el => setJsonPreviewRef(iface.id + '-req', el)"
                    >
                      <button
                        class="code-copy-btn"
                        :class="{ 'is-copied': copiedKey === iface.id + '-req' }"
                        @click.stop="copyAsJsCode(iface.requestBody.fields, iface.requestBody.json, iface.id + '-req')"
                        :title="copiedKey === iface.id + '-req' ? '已复制！' : '复制为 JS 对象'"
                      >
                        <el-icon v-if="copiedKey !== iface.id + '-req'"><CopyDocument /></el-icon>
                        <el-icon v-else><Select /></el-icon>
                      </button>
                      <pre v-html="highlightJson(buildAnnotatedJson(iface.requestBody.fields, iface.requestBody.json))"></pre>
                      <button class="json-expand-btn" @click="toggleExpandPanel(iface.id + '-req')">
                        <el-icon :size="12"><component :is="expandedPanels.has(iface.id + '-req') ? ArrowUp : ArrowDown" /></el-icon>
                        {{ expandedPanels.has(iface.id + '-req') ? '收起' : '展开' }}
                      </button>
                    </div>
                    <div v-show="getParamTab(iface.id, 'req') === 'table'" class="table-wrap">
                      <FieldTable :fields="iface.requestBody.fields" />
                    </div>
                    <div v-if="getParamTab(iface.id, 'req') === 'mock'" class="mock-panel">
                      <div class="mock-panel__actions">
                        <button class="mock-action-btn" @click="refreshMock(iface.id, 'req', iface.requestBody.fields)">
                          <el-icon><Refresh /></el-icon> 重新生成
                        </button>
                        <button class="mock-action-btn" @click="copyMock(iface.id, 'req')">
                          <el-icon><CopyDocument /></el-icon> 复制
                        </button>
                      </div>
                      <pre class="mock-code" v-html="highlightJson(formatJson(getMockData(iface.id, 'req', iface.requestBody.fields)))"></pre>
                    </div>
                  </template>
                </div>

                <!-- 出参 -->
                <div class="param-panel param-panel--response">
                  <div class="param-panel__header">
                    <div class="param-panel__title">
                      <span class="panel-dot panel-dot--green"></span>
                      出参 Response
                    </div>
                    <div class="param-panel__tabs">
                      <button
                        :class="['tab-btn', { active: getParamTab(iface.id, 'res') === 'json' }]"
                        @click="setParamTab(iface.id, 'res', 'json')"
                      >JSON</button>
                      <button
                        :class="['tab-btn', { active: getParamTab(iface.id, 'res') === 'table' }]"
                        @click="setParamTab(iface.id, 'res', 'table')"
                      >字段</button>
                      <button
                        v-if="iface.responses"
                        :class="['tab-btn', { active: getParamTab(iface.id, 'res') === 'mock' }]"
                        @click="setParamTab(iface.id, 'res', 'mock')"
                      >Mock</button>
                    </div>
                  </div>

                  <div v-if="!iface.responses" class="no-param">
                    <el-icon><InfoFilled /></el-icon> 无出参
                  </div>
                  <template v-else>
                    <div
                      v-show="getParamTab(iface.id, 'res') === 'json'"
                      class="json-preview"
                      :ref="el => setJsonPreviewRef(iface.id + '-res', el)"
                    >
                      <button
                        class="code-copy-btn"
                        :class="{ 'is-copied': copiedKey === iface.id + '-res' }"
                        @click.stop="copyAsJsCode(iface.responses.fields, iface.responses.json, iface.id + '-res')"
                        :title="copiedKey === iface.id + '-res' ? '已复制！' : '复制为 JS 对象'"
                      >
                        <el-icon v-if="copiedKey !== iface.id + '-res'"><CopyDocument /></el-icon>
                        <el-icon v-else><Select /></el-icon>
                      </button>
                      <pre v-html="highlightJson(buildAnnotatedJson(iface.responses.fields, iface.responses.json))"></pre>
                      <button class="json-expand-btn" @click="toggleExpandPanel(iface.id + '-res')">
                        <el-icon :size="12"><component :is="expandedPanels.has(iface.id + '-res') ? ArrowUp : ArrowDown" /></el-icon>
                        {{ expandedPanels.has(iface.id + '-res') ? '收起' : '展开' }}
                      </button>
                    </div>
                    <div v-show="getParamTab(iface.id, 'res') === 'table'" class="table-wrap">
                      <FieldTable :fields="iface.responses.fields" />
                    </div>
                    <div v-if="getParamTab(iface.id, 'res') === 'mock'" class="mock-panel">
                      <div class="mock-panel__actions">
                        <button class="mock-action-btn" @click="refreshMock(iface.id, 'res', iface.responses.fields)">
                          <el-icon><Refresh /></el-icon> 重新生成
                        </button>
                        <button class="mock-action-btn" @click="copyMock(iface.id, 'res')">
                          <el-icon><CopyDocument /></el-icon> 复制
                        </button>
                      </div>
                      <pre class="mock-code" v-html="highlightJson(formatJson(getMockData(iface.id, 'res', iface.responses.fields)))"></pre>
                    </div>
                  </template>
                </div>
              </div>
              <div
                class="card-resize-bar"
                @mousedown.prevent="startCardResize($event, iface.id)"
              ></div>
            </div>
        </div>
        <div v-if="hasMore" class="load-more-hint">
          <span>已显示 {{ displayedInterfaces.length }} / {{ tagFilteredInterfaces.length }}，向下滚动加载更多</span>
        </div>
        <!-- 返回顶部按钮 -->
        <Transition name="fade-up">
          <button
            v-if="showBackToTop"
            class="back-to-top"
            @click="scrollToTop"
            title="返回顶部"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 10L8 5L13 10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </Transition>
      </div>
    </div>

    <div v-else-if="source?.loading" class="status-page">
      <div class="loading-spinner">
        <el-icon class="is-loading" :size="36"><Loading /></el-icon>
      </div>
      <p>正在加载接口数据...</p>
    </div>

    <div v-else-if="source?.error" class="status-page">
      <el-result icon="error" :title="source.error">
        <template #extra>
          <el-button v-if="source?.url" type="primary" @click="handleRefresh">重新加载</el-button>
          <el-button v-else @click="router.back()">返回重新导入</el-button>
        </template>
      </el-result>
    </div>

    <ChangelogDialog :changelog="showChangelog ? currentChangelog : null" @close="closeChangelog" />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft, ArrowDown, ArrowUp, Search, Refresh,
  CopyDocument, Loading, InfoFilled, Select, Setting, Bell, Star, StarFilled,
  Sunny, Moon,
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useSwaggerStore } from '../store/useSwaggerStore'
import { useTemplateStore } from '../store/useTemplateStore'
import { useFavoriteStore } from '../store/useFavoriteStore'
import { buildCommentedJson } from '../utils/swaggerParser'
import { generateMock } from '../utils/mockGenerator'
import { renderApiCode } from '../utils/templateRenderer'
import FieldTable from '../components/FieldTable.vue'
import ChangelogDialog from '../components/ChangelogDialog.vue'

const route = useRoute()
const router = useRouter()
const store = useSwaggerStore()
const templateStore = useTemplateStore()
const favoriteStore = useFavoriteStore()
const sourceId = computed(() => route.params.id)

// 性能优化：为当前数据源构建一次收藏 Set，避免模板中逐个调用 isFavorite
const favSet = computed(() => {
  const set = new Set()
  for (const key of favoriteStore.favorites) {
    if (key.startsWith(sourceId.value + '::')) {
      set.add(key.slice(sourceId.value.length + 2)) // "METHOD::path"
    }
  }
  return set
})

function isFav(iface) {
  return favSet.value.has(`${iface.method}::${iface.path}`)
}

function toggleFav(iface) {
  favoriteStore.toggle(sourceId.value, iface.method, iface.path)
}

async function copyTemplate(tplId, iface) {
  if (tplId === '__config__') {
    templateStore.showConfig = true
    return
  }
  const tpl = templateStore.templates.find(t => t.id === tplId)
  if (!tpl) return
  try {
    const code = renderApiCode(tpl, iface)
    await navigator.clipboard.writeText(code)
    ElMessage.success(`「${tpl.name}」代码已复制`)
  } catch {
    ElMessage.error('复制失败')
  }
}

const source = computed(() => store.sources.find((s) => s.id === route.params.id))
const searchText = ref('')
const searchInputRef = ref(null)
const mainRef = ref(null)
const showBackToTop = ref(false)
const copiedKey = ref('')
const activeTag = ref('__all__')
const expandedIds = ref(new Set())

// 深色模式
const isDark = ref(document.documentElement.classList.contains('dark'))
function toggleDark() {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  localStorage.setItem('swagger_theme', isDark.value ? 'dark' : 'light')
}

function onMainScroll() {
  const el = mainRef.value
  if (!el) return
  showBackToTop.value = el.scrollTop > 300
  // 滚动到底部附近时加载更多
  if (hasMore.value && el.scrollTop + el.clientHeight >= el.scrollHeight - 200) {
    renderCount.value += PAGE_SIZE
  }
}

function scrollToTop() {
  mainRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
}

// 每个接口入参/出参独立的 tab 状态  key: `${ifaceId}-req` / `${ifaceId}-res`
const paramTabs = ref({})

function getParamTab(ifaceId, side) {
  return paramTabs.value[`${ifaceId}-${side}`] || 'json'
}
function setParamTab(ifaceId, side, tab) {
  paramTabs.value[`${ifaceId}-${side}`] = tab
  // 切换回 json 时恢复默认限高
  const key = `${ifaceId}-${side}`
  const el = jsonPreviewRefs[key]
  if (el && tab === 'json') {
    const set = new Set(expandedPanels.value)
    if (!set.has(key)) {
      el.style.maxHeight = '300px'
    }
  }
}

const filteredInterfaces = computed(() => {
  const all = source.value?.data?.interfaces || []
  if (!searchText.value) return all
  const kw = searchText.value.toLowerCase()
  return all.filter(
    (i) =>
      i.path.toLowerCase().includes(kw) ||
      i.summary.toLowerCase().includes(kw) ||
      i.method.toLowerCase().includes(kw)
  )
})

const favoriteCount = computed(() => {
  return filteredInterfaces.value.filter(i => isFav(i)).length
})

const PAGE_SIZE = 20

const tagFilteredInterfaces = computed(() => {
  const list = filteredInterfaces.value
  if (activeTag.value === '__all__') return list
  if (activeTag.value === '__favorites__') {
    return list.filter(i => isFav(i))
  }
  if (activeTag.value === '__untagged__') return list.filter((i) => !i.tags?.length)
  return list.filter((i) => i.tags?.includes(activeTag.value))
})

const renderCount = ref(PAGE_SIZE)

// 切换分组或搜索时重置分页
watch([activeTag, searchText], () => {
  renderCount.value = PAGE_SIZE
})

const displayedInterfaces = computed(() => {
  return tagFilteredInterfaces.value.slice(0, renderCount.value)
})

const hasMore = computed(() => renderCount.value < tagFilteredInterfaces.value.length)

const untaggedCount = computed(() =>
  (source.value?.data?.interfaces || []).filter((i) => !i.tags?.length).length
)

function getTagCount(tagName) {
  return filteredInterfaces.value.filter((i) => i.tags?.includes(tagName)).length
}

function handleTagSelect(tag) {
  activeTag.value = tag
  // 滚动到对应分组的第一个接口
  nextTick(() => {
    if (!mainRef.value) return
    let target = null
    if (tag === '__all__' || tag === '__favorites__') {
      target = mainRef.value.querySelector('.interface-card')
    } else if (tag === '__untagged__') {
      target = mainRef.value.querySelector('.interface-card[data-iface-tags=""]')
    } else {
      const cards = mainRef.value.querySelectorAll('.interface-card')
      for (const card of cards) {
        const tags = card.getAttribute('data-iface-tags') || ''
        if (tags.split(',').includes(tag)) { target = card; break }
      }
    }
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  })
}

function filterInterfaces() {
  activeTag.value = '__all__'
}

function toggleExpand(id) {
  const set = new Set(expandedIds.value)
  if (set.has(id)) set.delete(id)
  else set.add(id)
  expandedIds.value = set
}

// 带注释 JSON 构建
function buildAnnotatedJson(fields, json) {
  try {
    return buildCommentedJson(fields, json)
  } catch {
    return JSON.stringify(json, null, 2)
  }
}

// JSON 语法高亮（正则替换）
function highlightJson(str) {
  if (!str) return ''
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(
      /(\/\/ .+)/g,
      '<span class="jc-comment">$1</span>'
    )
    .replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")\s*:/g,
      '<span class="jc-key">$1</span>:'
    )
    .replace(
      /:\s*("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")/g,
      ': <span class="jc-string">$1</span>'
    )
    .replace(/:\s*(\b(true|false)\b)/g, ': <span class="jc-bool">$1</span>')
    .replace(/:\s*(\bnull\b)/g, ': <span class="jc-null">$1</span>')
    .replace(/:\s*(-?\d+\.?\d*)/g, ': <span class="jc-number">$1</span>')
}

function formatJson(obj) {
  if (!obj) return ''
  try { return JSON.stringify(obj, null, 2) } catch { return String(obj) }
}

// 复制纯净 JSON（不含注释）
async function copyJson(obj, label) {
  if (!obj) return ElMessage.warning(`${label}为空`)
  try {
    await navigator.clipboard.writeText(formatJson(obj))
    ElMessage.success(`${label} JSON 已复制`)
  } catch {
    ElMessage.error('复制失败，请手动复制')
  }
}

// 将 JSON 转为带注释的 JS 对象字面量（key 不加引号，注释取自 fields）
function jsValueLiteral(val) {
  if (val === null) return 'null'
  if (val === undefined) return 'undefined'
  if (typeof val === 'string') {
    const escaped = val.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
    return `'${escaped}'`
  }
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  return null // 对象/数组走 buildJsObject 递归
}

function buildJsObjectWithComments(fields, obj, indent = 0) {
  const pad = '  '.repeat(indent)
  const inner = '  '.repeat(indent + 1)

  // 构建字段描述映射
  const fieldMap = {}
  for (const f of fields || []) fieldMap[f.name] = f

  if (Array.isArray(obj)) {
    if (!obj.length) return '[]'
    const itemFields = fields || [] // 数组元素共用同一 fields
    const itemStr = buildJsObjectWithComments(itemFields, obj[0], indent + 1)
    return `[\n${inner}${itemStr}\n${pad}]`
  }

  if (obj !== null && typeof obj === 'object') {
    const entries = Object.entries(obj)
    if (!entries.length) return '{}'
    const lines = entries.map(([k, v]) => {
      const field = fieldMap[k]
      const comment = field?.description ? ` // ${field.description}` : ''
      const jsKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : `'${k}'`
      const childFields = field?.children || []

      let valStr
      const primitive = jsValueLiteral(v)
      if (primitive !== null) {
        valStr = primitive
      } else if (Array.isArray(v)) {
        if (!v.length) {
          valStr = '[]'
        } else {
          const itemStr = buildJsObjectWithComments(childFields, v[0], indent + 2)
          valStr = `[\n${'  '.repeat(indent + 2)}${itemStr}\n${inner}]`
        }
      } else {
        valStr = buildJsObjectWithComments(childFields, v, indent + 1)
      }

      return `${inner}${jsKey}: ${valStr}${comment}`
    })
    return `{\n${lines.join(',\n')}\n${pad}}`
  }

  return jsValueLiteral(obj) ?? String(obj)
}

// 复制为带注释的 JS 对象格式
async function copyAsJsCode(fields, obj, key) {
  if (!obj) return ElMessage.warning('暂无数据')
  try {
    const text = buildJsObjectWithComments(fields || [], obj)
    await navigator.clipboard.writeText(text)
    copiedKey.value = key
    setTimeout(() => { copiedKey.value = '' }, 2000)
  } catch {
    ElMessage.error('复制失败')
  }
}

async function copyCurl(iface) {
  try {
    await navigator.clipboard.writeText(iface.path)
    ElMessage.success('接口路径已复制')
  } catch {
    ElMessage.error('复制失败')
  }
}

// ===== Mock 数据管理 =====
const mockCache = ref({})

function getMockData(ifaceId, side, fields) {
  const key = `${ifaceId}-${side}`
  if (!mockCache.value[key]) {
    mockCache.value[key] = generateMock(fields)
  }
  return mockCache.value[key]
}

function refreshMock(ifaceId, side, fields) {
  const key = `${ifaceId}-${side}`
  mockCache.value[key] = generateMock(fields)
}

async function copyMock(ifaceId, side) {
  const key = `${ifaceId}-${side}`
  const data = mockCache.value[key]
  if (!data) return
  try {
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2))
    ElMessage.success('Mock 数据已复制')
  } catch {
    ElMessage.error('复制失败')
  }
}

// ===== JSON 代码框拖拽调整高度 =====
const jsonPreviewRefs = {}

function setJsonPreviewRef(key, el) {
  if (el) jsonPreviewRefs[key] = el
  else delete jsonPreviewRefs[key]
}

const expandedPanels = ref(new Set())

function toggleExpandPanel(key) {
  const el = jsonPreviewRefs[key]
  if (!el) return
  const set = new Set(expandedPanels.value)
  if (set.has(key)) {
    set.delete(key)
    el.style.maxHeight = '300px'
  } else {
    set.add(key)
    el.style.maxHeight = 'none'
  }
  expandedPanels.value = set
}

function startCardResize(e, ifaceId) {
  const reqEl = jsonPreviewRefs[ifaceId + '-req']
  const resEl = jsonPreviewRefs[ifaceId + '-res']
  if (!reqEl && !resEl) return

  const startY = e.clientY
  const reqStartH = reqEl ? reqEl.offsetHeight : 0
  const resStartH = resEl ? resEl.offsetHeight : 0
  const scrollEl = mainRef.value
  const startScroll = scrollEl ? scrollEl.scrollTop : 0

  if (reqEl) reqEl.style.maxHeight = reqStartH + 'px'
  if (resEl) resEl.style.maxHeight = resStartH + 'px'

  const bar = e.currentTarget
  bar.classList.add('is-dragging')
  document.body.style.cursor = 'ns-resize'
  document.body.style.userSelect = 'none'

  let autoScrollTimer = null

  function onMove(ev) {
    // 总位移 = 鼠标位移 + 外层容器滚动位移
    const scrollDelta = scrollEl ? scrollEl.scrollTop - startScroll : 0
    const delta = ev.clientY - startY + scrollDelta
    if (reqEl) reqEl.style.maxHeight = Math.max(60, reqStartH + delta) + 'px'
    if (resEl) resEl.style.maxHeight = Math.max(60, resStartH + delta) + 'px'

    // 鼠标接近容器底部时自动滚动
    if (scrollEl) {
      const rect = scrollEl.getBoundingClientRect()
      const distToBottom = rect.bottom - ev.clientY
      const distToTop = ev.clientY - rect.top

      if (distToBottom < 60) {
        // 越靠近底部滚越快
        const speed = Math.min(20, Math.max(3, (60 - distToBottom) / 3))
        startAutoScroll(speed)
      } else if (distToTop < 60) {
        const speed = -Math.min(20, Math.max(3, (60 - distToTop) / 3))
        startAutoScroll(speed)
      } else {
        stopAutoScroll()
      }
    }
  }

  function startAutoScroll(speed) {
    stopAutoScroll()
    autoScrollTimer = setInterval(() => {
      if (!scrollEl) return
      scrollEl.scrollTop += speed
      // 滚动后重新计算高度
      const scrollDelta = scrollEl.scrollTop - startScroll
      const lastMouseY = lastY
      const delta = lastMouseY - startY + scrollDelta
      if (reqEl) reqEl.style.maxHeight = Math.max(60, reqStartH + delta) + 'px'
      if (resEl) resEl.style.maxHeight = Math.max(60, resStartH + delta) + 'px'
    }, 16)
  }

  function stopAutoScroll() {
    if (autoScrollTimer) {
      clearInterval(autoScrollTimer)
      autoScrollTimer = null
    }
  }

  let lastY = startY
  function onMoveWrapper(ev) {
    lastY = ev.clientY
    onMove(ev)
  }

  function onUp() {
    stopAutoScroll()
    bar.classList.remove('is-dragging')
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    document.removeEventListener('mousemove', onMoveWrapper)
    document.removeEventListener('mouseup', onUp)
  }

  document.addEventListener('mousemove', onMoveWrapper)
  document.addEventListener('mouseup', onUp)
}

const showChangelog = ref(false)
const currentChangelog = computed(() => store.changelogs[route.params.id] || null)

async function handleRefresh() {
  const result = await store.refreshSource(source.value?.id)
  if (result?.isFileSource) {
    ElMessage.info('文件导入的数据源无法自动刷新，请返回首页重新编辑导入')
    return
  }
  // 刷新后如果检测到变更，自动弹出
  if (currentChangelog.value) {
    showChangelog.value = true
  }
}

function closeChangelog() {
  showChangelog.value = false
  store.dismissChangelog(route.params.id)
}

function handleKeydown(e) {
  // 仅 / 键唤起搜索框，Ctrl+F 留给浏览器原生搜索
  if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '/') {
    const activeEl = document.activeElement
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) return
    e.preventDefault()
    searchInputRef.value?.focus()
  }
  // Escape 清空并失焦
  if (e.key === 'Escape' && document.activeElement === searchInputRef.value?.input) {
    searchText.value = ''
    filterInterfaces()
    searchInputRef.value?.blur()
  }
}

function scrollToInterface(ifaceId) {
  nextTick(() => {
    if (!mainRef.value) return
    const card = mainRef.value.querySelector(`[data-iface-id="${ifaceId}"]`)
    if (card) {
      // 展开
      const set = new Set(expandedIds.value)
      set.add(ifaceId)
      expandedIds.value = set
      // 滚动
      nextTick(() => {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' })
        // 高亮闪烁
        card.classList.add('iface-highlight')
        setTimeout(() => card.classList.remove('iface-highlight'), 2000)
      })
    }
  })
}

onMounted(() => {
  if (!source.value?.data && !source.value?.loading) {
    store.refreshSource(route.params.id)
  }
  document.addEventListener('keydown', handleKeydown)

  // 从搜索结果直达：自动展开并滚动到目标接口
  const targetIface = route.query.iface
  if (targetIface) {
    // 数据可能还在从 IndexedDB 恢复，需要等待
    const tryScroll = () => {
      if (source.value?.data?.interfaces?.length) {
        scrollToInterface(targetIface)
      } else {
        setTimeout(tryScroll, 100)
      }
    }
    tryScroll()
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<style scoped>
.detail-page { height: 100vh; overflow: hidden; background: var(--color-bg); display: flex; flex-direction: column; }

/* ── Header ── */
.detail-header {
  display: flex; align-items: center; gap: 0; padding: 0 16px; height: 56px;
  background: var(--color-nav-bg); backdrop-filter: blur(16px) saturate(180%);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  border-bottom: 1px solid var(--color-border); flex-shrink: 0; z-index: 50;
}

.back-btn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; padding: 0;
  border: none; border-radius: var(--radius-sm);
  background: transparent; color: var(--color-text-3);
  cursor: pointer; outline: none; flex-shrink: 0;
  transition: all 0.15s var(--ease-out);
}
.back-btn:hover { background: var(--color-surface-2); color: var(--color-text-1); }
.back-btn:active { transform: scale(0.92); }

.header-divider { width: 1px; height: 16px; background: var(--color-border); margin: 0 12px; flex-shrink: 0; }
.detail-title { flex: 1; display: flex; align-items: center; gap: 8px; min-width: 0; }
.detail-name { font-size: 14px; font-weight: 600; letter-spacing: -0.01em; color: var(--color-text-1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.version-tag { flex-shrink: 0; }
.detail-desc { font-size: 12px; color: var(--color-text-4); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }

.search-wrap { position: relative; }
.search-input { width: 240px; }
.search-input :deep(.el-input__wrapper) { background: var(--color-surface-2) !important; box-shadow: inset 0 1px 2px rgba(0,0,0,0.04), 0 0 0 1px var(--color-border) !important; height: 32px; }
.search-input :deep(.el-input__wrapper.is-focus) { box-shadow: 0 0 0 2px var(--color-primary) !important; background: var(--color-surface) !important; }
.search-input :deep(.el-input__inner) { font-size: 13px; }

.search-kbd { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 4px; border: 1px solid var(--color-border-hover); border-radius: 4px; font-size: 11px; color: var(--color-text-4); background: var(--color-surface-2); font-family: 'Inter', sans-serif; font-style: normal; line-height: 1; pointer-events: none; }

.expand-text-btn, .refresh-btn {
  display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px;
  border: 1px solid var(--color-border); border-radius: var(--radius-sm);
  background: var(--color-surface); color: var(--color-text-2); font-size: 13px; font-weight: 500;
  cursor: pointer; outline: none; white-space: nowrap; height: 34px;
  transition: all 0.15s var(--ease-out);
}
.expand-text-btn:hover, .refresh-btn:hover { background: var(--color-surface-2); border-color: var(--color-border-hover); color: var(--color-text-1); }
.expand-text-btn:active, .refresh-btn:active { transform: scale(0.98); }
.refresh-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.changelog-btn {
  display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px;
  border: 1px solid rgba(217,119,6,0.25); border-radius: var(--radius-sm);
  background: rgba(217,119,6,0.06); color: var(--color-warning); font-size: 13px; font-weight: 600;
  cursor: pointer; outline: none; white-space: nowrap; height: 34px; transition: all 0.15s;
}
.changelog-btn:hover { background: rgba(217,119,6,0.12); border-color: rgba(217,119,6,0.35); }
.changelog-badge {
  display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px;
  padding: 0 5px; background: var(--color-warning); color: #fff; border-radius: 9px;
  font-size: 11px; font-weight: 700; font-family: 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums;
}

/* ── Content ── */
.detail-content { display: flex; flex: 1; min-height: 0; overflow: hidden; }

/* ── Sidebar ── */
.detail-sidebar {
  width: 260px; flex-shrink: 0; background: var(--color-surface);
  border-right: 1px solid var(--color-border); overflow-y: auto; overflow-x: hidden;
  padding: 8px 0 24px; height: 100%;
}

.sidebar-header {
  padding: 14px 16px 8px; font-size: 11px; font-weight: 600; color: var(--color-text-4);
  text-transform: uppercase; letter-spacing: 0.06em;
}

.sidebar-item {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 12px 8px 14px; cursor: pointer; border-left: 2px solid transparent;
  transition: all 0.1s; margin: 1px 0;
}
.sidebar-item:hover { background: var(--color-surface-2); }
.sidebar-item.active { background: var(--color-primary-soft); border-left-color: var(--color-primary); }

.sidebar-item__label { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.sidebar-item__name { font-size: 14px; color: var(--color-text-1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; line-height: 1.4; }
.sidebar-item.active .sidebar-item__name { color: var(--color-primary); font-weight: 600; }
.sidebar-item__desc { font-size: 11px; color: var(--color-text-4); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.4; }

.sidebar-item__count {
  flex-shrink: 0; font-size: 11px; color: var(--color-text-4); background: var(--color-surface-2);
  border-radius: 4px; padding: 1px 6px; font-weight: 500; font-family: 'JetBrains Mono', monospace;
  min-width: 20px; text-align: center; font-variant-numeric: tabular-nums;
}
.sidebar-item.active .sidebar-item__count { background: var(--color-primary-muted); color: var(--color-primary); }

/* ── Main ── */
.detail-main { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 16px 20px 80px; display: flex; flex-direction: column; gap: 8px; height: 100%; position: relative; }

/* ── Interface Cards ── */
.interface-card {
  background: var(--color-surface); border-radius: var(--radius-md); border: 1px solid var(--color-border);
  overflow: hidden; flex-shrink: 0; transition: border-color 0.15s, box-shadow 0.15s;
}
.interface-card:hover { box-shadow: var(--shadow-sm); }
.interface-card.is-expanded { border-color: var(--color-primary-muted); box-shadow: var(--shadow-sm); }

.iface-header {
  display: flex; align-items: center; justify-content: space-between; padding: 10px 14px;
  cursor: pointer; user-select: none; gap: 10px; transition: background 0.1s;
}
.iface-header:hover { background: var(--color-surface-2); }

.iface-left { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }

/* method-badge uses global styles */

.iface-path { font-family: 'JetBrains Mono', monospace; font-size: 13px; color: var(--color-text-1); font-weight: 500; flex-shrink: 0; letter-spacing: -0.01em; }
.iface-summary { font-size: 12px; color: var(--color-text-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.deprecated-tag {
  font-size: 10px; color: var(--color-danger); background: rgba(245,108,108,0.1); border: 1px solid rgba(245,108,108,0.25);
  border-radius: 4px; padding: 1px 6px; flex-shrink: 0; font-weight: 500;
}

.iface-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }

.fav-btn {
  display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px;
  border: none; border-radius: var(--radius-sm); background: transparent; color: var(--color-text-4);
  cursor: pointer; outline: none; font-size: 15px; transition: color 0.15s;
}
.fav-btn:hover { color: var(--color-warning); }
.fav-btn.is-fav { color: var(--color-warning); }

.export-btn, .curl-btn {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px;
  border: 1px solid var(--color-border); border-radius: var(--radius-sm);
  background: var(--color-surface); color: var(--color-text-3); font-size: 11px; font-weight: 500;
  cursor: pointer; outline: none; white-space: nowrap; transition: all 0.15s;
}
.curl-btn { font-family: 'JetBrains Mono', monospace; font-weight: 600; letter-spacing: 0.02em; }
.export-btn:hover, .curl-btn:hover { border-color: var(--color-border-active); color: var(--color-text-1); background: var(--color-surface-2); }
.export-btn:active, .curl-btn:active { transform: scale(0.97); }
.curl-btn .el-icon { font-size: 11px; }

.expand-icon { transition: transform 0.2s var(--ease-out); color: var(--color-text-4); font-size: 13px; flex-shrink: 0; }
.expand-icon.expanded { transform: rotate(180deg); color: var(--color-primary); }

.load-more-hint { text-align: center; padding: 16px 0; font-size: 12px; color: var(--color-text-4); flex-shrink: 0; }

.iface-highlight { animation: highlight-flash 2s ease-out; }
@keyframes highlight-flash { 0%, 30% { box-shadow: 0 0 0 2px var(--color-primary-muted); } 100% { box-shadow: none; } }

.iface-body { border-top: 1px solid var(--color-border); }
.param-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; }

.param-panel { padding: 12px 14px; min-width: 0; overflow: hidden; }
.param-panel--request { border-right: 1px solid var(--color-border); }
.param-panel__header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.param-panel__title { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--color-text-2); letter-spacing: 0; flex: 1; font-family: 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei', 'Inter', sans-serif; }

.panel-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.panel-dot--blue { background: var(--color-primary); }
.panel-dot--green { background: var(--color-success); }

/* Tab: underline style */
.param-panel__tabs { display: flex; gap: 0; border-bottom: 1px solid var(--color-border); }
.tab-btn {
  padding: 4px 10px 6px; font-size: 12px; border: none; background: transparent;
  cursor: pointer; color: var(--color-text-3); font-weight: 500; outline: none;
  border-bottom: 2px solid transparent; margin-bottom: -1px; transition: color 0.15s, border-color 0.15s;
}
.tab-btn.active { color: var(--color-primary); border-bottom-color: var(--color-primary); font-weight: 600; }
.tab-btn:hover:not(.active) { color: var(--color-text-2); }

.no-param { display: flex; align-items: center; gap: 6px; color: var(--color-text-4); font-size: 12px; padding: 16px 0; }

/* ── Code Panels ── */
.json-preview {
  position: relative; background: var(--color-code-bg); border-radius: var(--radius-md);
  padding: 12px 14px 6px; min-height: 60px; max-height: 300px; border: 1px solid var(--color-border);
  overflow-x: auto; overflow-y: auto;
}
.json-preview pre {
  margin: 0; font-size: 12px; font-family: 'JetBrains Mono', monospace; line-height: 1.75;
  white-space: pre; color: var(--color-text-2); padding-right: 40px;
}

.json-preview :deep(.jc-key)     { color: var(--color-code-key); }
.json-preview :deep(.jc-string)  { color: var(--color-code-string); }
.json-preview :deep(.jc-number)  { color: var(--color-code-number); }
.json-preview :deep(.jc-bool)    { color: var(--color-code-bool); }
.json-preview :deep(.jc-null)    { color: var(--color-code-null); }
.json-preview :deep(.jc-comment) { color: var(--color-code-comment); font-style: normal; font-family: 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei', sans-serif; font-size: 12px; opacity: 0.85; }

.code-copy-btn {
  position: sticky; float: right; top: 0; right: 0; margin-left: 8px; margin-bottom: -26px;
  width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;
  background: var(--color-surface-2); border: 1px solid var(--color-border);
  border-radius: var(--radius-sm); color: var(--color-text-3); cursor: pointer; outline: none;
  z-index: 10; font-size: 12px; transition: all 0.15s;
}
.code-copy-btn:hover { background: var(--color-surface-3); color: var(--color-text-1); }
.code-copy-btn.is-copied { background: rgba(5,150,105,0.1); border-color: rgba(5,150,105,0.25); color: var(--color-success); }

/* 卡片底部拖拽条 — 贴底 */
.card-resize-bar {
  height: 4px;
  cursor: ns-resize;
  background: transparent;
  transition: background 0.15s;
  flex-shrink: 0;
  border-radius: 0 0 var(--radius-md) var(--radius-md);
}
.card-resize-bar:hover { background: var(--color-primary); height: 4px; }
.card-resize-bar.is-dragging { background: var(--color-primary); height: 4px; }

/* JSON 面板内右下角展开/折叠按钮 */
.json-expand-btn {
  position: sticky;
  bottom: 2px;
  float: right;
  margin-top: -24px;
  margin-right: 2px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  background: var(--color-surface-2);
  color: var(--color-text-3);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  outline: none;
  z-index: 10;
  opacity: 0.75;
  transition: opacity 0.15s, background 0.15s, color 0.15s;
}
.json-expand-btn:hover { opacity: 1; background: var(--color-surface-3); color: var(--color-text-1); }

.table-wrap { border-radius: var(--radius-sm); overflow: hidden; border: 1px solid var(--color-border); }

.mock-panel { background: var(--color-code-bg); border-radius: var(--radius-md); border: 1px solid var(--color-border); overflow: hidden; }
.mock-panel__actions { display: flex; gap: 6px; padding: 6px 10px; border-bottom: 1px solid var(--color-border); }
.mock-action-btn {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px;
  border: 1px solid var(--color-border); border-radius: var(--radius-sm);
  background: var(--color-surface); color: var(--color-text-3); font-size: 11px;
  cursor: pointer; outline: none; transition: all 0.15s;
}
.mock-action-btn:hover { background: var(--color-surface-2); color: var(--color-text-1); }
.mock-code {
  margin: 0; padding: 10px 14px; font-size: 12px; font-family: 'JetBrains Mono', monospace;
  line-height: 1.75; white-space: pre; color: var(--color-text-2); overflow: auto; max-height: 300px;
}
.mock-code :deep(.jc-key)     { color: var(--color-code-key); }
.mock-code :deep(.jc-string)  { color: var(--color-code-string); }
.mock-code :deep(.jc-number)  { color: var(--color-code-number); }
.mock-code :deep(.jc-bool)    { color: var(--color-code-bool); }
.mock-code :deep(.jc-null)    { color: var(--color-code-null); }

/* ── Back to top ── */
.back-to-top {
  position: fixed; right: 28px; bottom: 36px; width: 36px; height: 36px;
  display: flex; align-items: center; justify-content: center;
  background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 50%;
  color: var(--color-text-3); cursor: pointer; box-shadow: var(--shadow-md);
  outline: none; z-index: 200; transition: all 0.2s var(--ease-out);
}
.back-to-top:hover { background: var(--color-primary); border-color: var(--color-primary); color: #fff; transform: translateY(-2px); }

.fade-up-enter-active, .fade-up-leave-active { transition: opacity 0.2s, transform 0.2s; }
.fade-up-enter-from, .fade-up-leave-to { opacity: 0; transform: translateY(8px); }

.status-page { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; color: var(--color-text-3); }
.loading-spinner { width: 56px; height: 56px; display: flex; align-items: center; justify-content: center; background: var(--color-primary-soft); border-radius: 50%; color: var(--color-primary); }

/* ── Dropdown override ── */
:deep(.el-dropdown-menu) { padding: 4px !important; border-radius: var(--radius-md) !important; border: 1px solid var(--color-border) !important; background: var(--color-elevated) !important; box-shadow: var(--shadow-lg) !important; min-width: 140px; }
:deep(.el-dropdown-menu__item) { border-radius: var(--radius-sm) !important; font-size: 13px !important; padding: 7px 12px !important; color: var(--color-text-2) !important; display: flex; align-items: center; gap: 7px; transition: background 0.1s, color 0.1s; }
:deep(.el-dropdown-menu__item:not(.is-disabled):hover) { background: var(--color-primary-soft) !important; color: var(--color-primary) !important; }
:deep(.el-dropdown-menu__item.el-dropdown-menu__item--divided) { border-top: 1px solid var(--color-border) !important; margin-top: 4px !important; padding-top: 7px !important; color: var(--color-text-3) !important; }
:deep(.el-dropdown-menu__item.el-dropdown-menu__item--divided:hover) { background: var(--color-surface-2) !important; color: var(--color-text-2) !important; }
</style>
