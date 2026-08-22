<template>
  <header class="top-bar">
   <div class="top-bar__inner">
    <div class="top-bar__left">
      <div class="logo">
        <div class="logo-icon">
          <el-icon :size="18"><Connection /></el-icon>
        </div>
        <span class="logo-text">Swagger<span> 接口管理</span></span>
      </div>
    </div>

    <div class="top-bar__center">
      <el-input
        v-model="searchKeyword"
        placeholder="搜索接口 URL、名称..."
        clearable
        class="search-input"
        @input="emit('search', searchKeyword)"
        @clear="emit('search', '')"
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>
    </div>

    <div class="top-bar__right">
      <el-tooltip content="从 URL 导入" placement="bottom">
        <el-button type="primary" @click="emit('import-url')">
          <el-icon><Link /></el-icon>
          <span>URL 导入</span>
        </el-button>
      </el-tooltip>

      <el-tooltip content="从 JSON 文件导入" placement="bottom">
        <el-button type="success" @click="emit('import-file')">
          <el-icon><Document /></el-icon>
          <span>JSON 导入</span>
        </el-button>
      </el-tooltip>

      <el-divider direction="vertical" />

      <el-tooltip content="刷新全部" placement="bottom">
        <el-button
          :loading="refreshing"
          :icon="Refresh"
          circle
          @click="handleRefreshAll"
        />
      </el-tooltip>

      <el-tooltip content="切换布局" placement="bottom">
        <el-dropdown @command="handleLayoutChange" trigger="click">
          <el-button :icon="Grid" circle />
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="opt in layoutOptions"
                :key="opt.value"
                :command="opt.value"
                :class="{ 'is-active': currentLayout === opt.value }"
              >
                <el-icon><component :is="opt.icon" /></el-icon>
                {{ opt.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </el-tooltip>

      <el-divider direction="vertical" />

      <el-tooltip :content="isDark ? '切换为亮色' : '切换为暗色'" placement="bottom">
        <el-button circle @click="toggleDark">
          <el-icon><component :is="isDark ? Sunny : Moon" /></el-icon>
        </el-button>
      </el-tooltip>

      <el-dropdown trigger="click" @command="handleConfigCommand">
        <el-button circle>
          <el-icon><Setting /></el-icon>
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="template">
              <el-icon><EditPen /></el-icon>
              代码模板配置
            </el-dropdown-item>
            <el-dropdown-item divided command="export">
              <el-icon><Download /></el-icon>
              导出全部配置
            </el-dropdown-item>
            <el-dropdown-item command="import">
              <el-icon><Upload /></el-icon>
              导入配置
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <input
        ref="configFileInput"
        type="file"
        accept=".json"
        style="display:none"
        @change="handleConfigImport"
      />
    </div>
   </div>
  </header>
</template>

<script setup>
import { ref } from 'vue'
import { Connection, Search, Link, Document, Refresh, Grid, Menu, Grid as Grid2, Setting, Download, Upload, Sunny, Moon, EditPen } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useSwaggerStore } from '../store/useSwaggerStore'
import { useTemplateStore } from '../store/useTemplateStore'

const emit = defineEmits(['import-url', 'import-file', 'search', 'layout-change'])
const templateStore = useTemplateStore()

const store = useSwaggerStore()
const searchKeyword = ref('')
const refreshing = ref(false)
const currentLayout = ref(store.layout)

const layoutOptions = [
  { value: 'grid-2', label: '2 列网格', icon: Grid },
  { value: 'grid-3', label: '3 列网格', icon: Grid2 },
  { value: 'grid-4', label: '4 列网格', icon: Grid2 },
  { value: 'list', label: '列表视图', icon: Menu },
]

async function handleRefreshAll() {
  if (!store.sources.length) {
    ElMessage.info('暂无数据源')
    return
  }
  refreshing.value = true
  await store.refreshAll()
  refreshing.value = false
  const skipped = store.sources.filter((s) => !s.url).length
  if (skipped > 0) {
    ElMessage.success(`刷新完成（已跳过 ${skipped} 个文件导入的数据源）`)
  } else {
    ElMessage.success('全部刷新完成')
  }
}

function handleLayoutChange(val) {
  currentLayout.value = val
  store.layout = val
  emit('layout-change', val)
}

// 深色模式
const isDark = ref(localStorage.getItem('swagger_theme') === 'dark')
// 启动时应用已保存的主题
if (isDark.value) document.documentElement.classList.add('dark')

function toggleDark() {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  localStorage.setItem('swagger_theme', isDark.value ? 'dark' : 'light')
}

const configFileInput = ref(null)

function handleConfigCommand(cmd) {
  if (cmd === 'template') templateStore.showConfig = true
  if (cmd === 'export') exportConfig()
  if (cmd === 'import') configFileInput.value?.click()
}

function exportConfig() {
  const config = {
    _type: 'swagger-tool-config',
    _version: 1,
    templates: templateStore.templates,
    sources: store.sources.map(({ id, name, url, docsUrl }) => ({ id, name, url, docsUrl })),
    layout: store.layout,
  }
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `swagger-tool-config-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(a.href)
  ElMessage.success('配置已导出')
}

async function handleConfigImport(e) {
  const file = e.target.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const config = JSON.parse(text)
    if (config._type !== 'swagger-tool-config') {
      ElMessage.error('无效的配置文件')
      return
    }
    // 导入模板
    if (Array.isArray(config.templates) && config.templates.length) {
      const existing = templateStore.templates.map(t => t.id)
      for (const tpl of config.templates) {
        if (existing.includes(tpl.id)) {
          templateStore.updateTemplate(tpl.id, tpl)
        } else {
          templateStore.addTemplate(tpl)
        }
      }
    }
    // 导入数据源（仅有 URL 的，自动刷新拉取数据）
    if (Array.isArray(config.sources)) {
      const existingIds = store.sources.map(s => s.id)
      const existingUrls = store.sources.map(s => s.url).filter(Boolean)
      for (const src of config.sources) {
        if (!src.url) continue
        if (existingIds.includes(src.id) || existingUrls.includes(src.url)) continue
        // 老版本配置文件没有 docsUrl，兜个空值
        await store.addSource({ name: src.name, url: src.url, docsUrl: src.docsUrl || '' })
      }
    }
    // 导入布局
    if (config.layout) {
      store.layout = config.layout
      currentLayout.value = config.layout
      emit('layout-change', config.layout)
    }
    ElMessage.success('配置导入成功')
  } catch {
    ElMessage.error('配置文件解析失败')
  } finally {
    e.target.value = ''
  }
}
</script>

<style scoped>
/* 通栏只负责背景和分隔线，内容由 __inner 收进和卡片区一致的宽度里，
   否则宽屏下 logo 贴最左、按钮贴最右，和下方居中的卡片对不齐 */
.top-bar {
  display: flex;
  justify-content: center;
  height: 56px;
  flex-shrink: 0;
  /* 对齐内容区的 scrollbar-gutter 留白，否则窄窗下会差一个滚动条宽 */
  padding: 0 var(--scrollbar-w);
  background: var(--color-nav-bg);
  backdrop-filter: blur(16px) saturate(180%);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  border-bottom: 1px solid var(--color-border);
  z-index: 100;
}

.top-bar__inner {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  max-width: var(--content-max);
  padding: 0 var(--content-pad);
  box-sizing: border-box;
}

.top-bar__left { flex-shrink: 0; }

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}

.logo-icon {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-primary);
  border-radius: var(--radius-sm);
  color: #fff;
}

.logo-text {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-1);
  letter-spacing: -0.01em;
  font-family: var(--font-sans);
}

.logo-text span {
  font-weight: 400;
  color: var(--color-text-3);
  margin-left: 1px;
}

/* 搜索框吃掉 logo 和右侧按钮之间的空间，宽屏下不再留一大段空白；
   上限防止超宽屏拉成一条过长的输入框 */
.top-bar__center {
  flex: 1 1 auto;
  min-width: 200px;
  max-width: 560px;
}

.search-input { width: 100%; }

.search-input :deep(.el-input__wrapper) {
  background: var(--color-surface-2) !important;
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.04), 0 0 0 1px var(--color-border) !important;
  border-radius: var(--radius-sm) !important;
  height: 34px;
}

.search-input :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 2px var(--color-primary) !important;
  background: var(--color-surface) !important;
}

.top-bar__right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  margin-left: auto;
}

.top-bar__right :deep(.el-button) {
  font-size: 13px !important;
  height: 34px;
  padding: 0 14px;
}

.top-bar__right :deep(.el-button.is-circle) {
  width: 34px;
  height: 34px;
  padding: 0;
  font-size: 16px !important;
}

.top-bar__right :deep(.el-button.is-circle .el-icon) {
  font-size: 18px !important;
}

.top-bar__right :deep(.el-divider--vertical) {
  height: 16px;
  margin: 0 4px;
  border-color: var(--color-border);
}

.el-dropdown-menu .is-active {
  color: var(--color-primary);
  font-weight: 600;
}
</style>
