<template>
  <div class="home-page">
    <TopBar
      @import-url="openDialog('url')"
      @import-file="openDialog('file')"
      @search="handleGlobalSearch"
      @layout-change="handleLayoutChange"
    />

    <!-- home-body 通栏，只负责滚动（滚动条贴窗口右缘）；
         宽度约束交给内层，这样内容居中而滚动条不会悬在内容边上 -->
    <div class="home-body">
     <div class="home-body__inner">
      <!-- 全局搜索结果 -->
      <Transition name="fade">
        <div v-if="globalSearch" class="search-results">
          <div class="search-results__header">
            <div class="search-results__info">
              <el-icon><Search /></el-icon>
              「{{ globalSearch }}」共 <strong>{{ searchResults.length }}</strong> 条结果
            </div>
            <el-button size="small" plain @click="clearSearch">清除</el-button>
          </div>
          <div class="result-list">
            <div
              v-for="item in searchResults"
              :key="item.id + item.sourceId"
              class="result-item"
              @click="gotoDetail(item)"
            >
              <span :class="['method-badge', `method-${item.method.toLowerCase()}`]">
                {{ item.method }}
              </span>
              <span class="result-path">{{ item.path }}</span>
              <span class="result-summary">{{ item.summary }}</span>
              <span class="result-source">{{ item.sourceName }}</span>
              <el-icon class="result-arrow"><ArrowRight /></el-icon>
            </div>
            <div v-if="!searchResults.length" class="result-empty">
              未找到匹配的接口
            </div>
          </div>
        </div>
      </Transition>

      <!-- 卡片区 -->
      <div v-if="!globalSearch">
        <div class="section-header">
          <div class="section-title">
            <span class="section-title__text">系统列表</span>
            <span class="source-count">{{ store.sources.length }}</span>
          </div>
          <div class="section-hint" v-if="store.sources.length > 1">
            <el-icon><Rank /></el-icon>
            拖动卡片左上角图标可排序
          </div>
        </div>

        <div v-if="store.sources.length === 0" class="empty-state">
          <div class="empty-icon">
            <el-icon :size="48"><Connection /></el-icon>
          </div>
          <p class="empty-title">还没有数据源</p>
          <p class="empty-desc">通过 URL 地址或 JSON 文件导入 Swagger 接口文档</p>
          <div class="empty-actions">
            <el-button type="primary" size="large" @click="openDialog('url')">
              <el-icon><Link /></el-icon> 从 URL 导入
            </el-button>
            <el-button size="large" @click="openDialog('file')">
              <el-icon><Document /></el-icon> 从文件导入
            </el-button>
          </div>
        </div>

        <div v-else>
          <draggable
            v-model="draggableSources"
            item-key="id"
            :class="['card-grid', layoutClass]"
            handle=".drag-handle"
            animation="220"
            ghost-class="card-ghost"
            chosen-class="card-chosen"
          >
            <template #item="{ element }">
              <SystemCard
                :source="element"
                :is-list-view="currentLayout === 'list'"
                @edit="openEditDialog"
              />
            </template>
            <template #footer>
              <div class="add-card" @click="openDialog('url')">
                <div class="add-card__icon">
                  <el-icon :size="24"><Plus /></el-icon>
                </div>
                <span>添加数据源</span>
              </div>
            </template>
          </draggable>
        </div>
      </div>
     </div>
    </div>

    <AddSourceDialog
      v-model="dialogVisible"
      :edit-data="editData"
      :default-import-type="defaultImportType"
      @success="dialogVisible = false"
    />
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Link, Document, Plus, Search, ArrowRight, Rank, Connection } from '@element-plus/icons-vue'
import draggable from 'vuedraggable'
import TopBar from '../components/TopBar.vue'
import SystemCard from '../components/SystemCard.vue'
import AddSourceDialog from '../components/AddSourceDialog.vue'
import { useSwaggerStore } from '../store/useSwaggerStore'

const store = useSwaggerStore()
const router = useRouter()

const dialogVisible = ref(false)
const editData = ref(null)
const defaultImportType = ref('url')
const globalSearch = ref('')
const currentLayout = ref(store.layout)

// 拖拽排序双向绑定
const draggableSources = computed({
  get: () => store.sources,
  set: (val) => store.reorderSources(val),
})

const layoutClass = computed(() => {
  const map = {
    'grid-2': 'layout-2',
    'grid-3': 'layout-3',
    'grid-4': 'layout-4',
    list: 'layout-list',
  }
  return map[currentLayout.value] || 'layout-3'
})

const searchResults = computed(() => {
  if (!globalSearch.value) return []
  const kw = globalSearch.value.toLowerCase()
  const results = []
  for (const source of store.sources) {
    for (const iface of source.data?.interfaces || []) {
      if (
        iface.path.toLowerCase().includes(kw) ||
        iface.summary.toLowerCase().includes(kw) ||
        iface.method.toLowerCase().includes(kw)
      ) {
        results.push({ ...iface, sourceId: source.id, sourceName: source.name })
      }
    }
  }
  return results
})

function openDialog(type) {
  editData.value = null
  defaultImportType.value = type
  dialogVisible.value = true
}

function openEditDialog(source) {
  editData.value = source
  dialogVisible.value = true
}

function handleGlobalSearch(kw) {
  globalSearch.value = kw
}

function clearSearch() {
  globalSearch.value = ''
}

function handleLayoutChange(layout) {
  currentLayout.value = layout
}

function gotoDetail(item) {
  router.push({ path: `/detail/${item.sourceId}`, query: { iface: item.id } })
}
</script>

<style scoped>
/* 顶栏固定、只有内容区滚动。和 DetailView 的 .detail-page / .detail-main 是同一套结构 */
.home-page {
  height: 100vh;
  background: var(--color-bg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.home-body {
  flex: 1;
  /* flex 子项默认 min-height:auto，不置 0 的话内容会把容器撑高而不是产生滚动条 */
  min-height: 0;
  overflow-y: auto;
  /* 两侧都预留滚动条宽度：一是让居中基准和顶栏一致（否则差半个滚动条宽），
     二是滚动条出现/消失时内容不会左右跳动 */
  scrollbar-gutter: stable both-edges;
}

.home-body__inner {
  padding: 28px var(--content-pad);
  max-width: var(--content-max);
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.section-title__text {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--color-text-1);
}

.source-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  background: var(--color-surface-2);
  color: var(--color-text-3);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.section-hint {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--color-text-4);
}

.card-grid { display: grid; gap: 16px; }
.layout-2 { grid-template-columns: repeat(2, 1fr); }
.layout-3 { grid-template-columns: repeat(3, 1fr); }
.layout-4 { grid-template-columns: repeat(4, 1fr); }
.layout-list { grid-template-columns: 1fr; }

@media (max-width: 1200px) { .layout-4 { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 900px)  { .layout-3, .layout-4 { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 600px)  { .layout-2, .layout-3, .layout-4 { grid-template-columns: 1fr; } }

:global(.card-ghost) { opacity: 0.25; border: 1.5px dashed var(--color-primary) !important; }
:global(.card-chosen) { box-shadow: var(--shadow-lg) !important; transform: scale(1.02) !important; z-index: 10; }

.add-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: transparent;
  border: 1.5px dashed var(--color-border-hover);
  border-radius: var(--radius-lg);
  padding: 24px;
  cursor: pointer;
  color: var(--color-text-4);
  min-height: 160px;
  transition: all 0.2s var(--ease-out);
}

.add-card:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
  background: var(--color-primary-soft);
}

.add-card__icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-surface-2);
  border-radius: var(--radius-md);
  transition: all 0.2s var(--ease-out);
}
.add-card:hover .add-card__icon { background: var(--color-primary-muted); }
.add-card span { font-size: 13px; font-weight: 500; }

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 100px 0;
  gap: 14px;
}

.empty-icon {
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-primary-soft);
  border-radius: 18px;
  color: var(--color-primary);
  margin-bottom: 4px;
}

.empty-title { font-size: 17px; font-weight: 600; color: var(--color-text-1); margin: 0; letter-spacing: -0.01em; }
.empty-desc { font-size: 13px; color: var(--color-text-3); margin: 0; text-align: center; max-width: 320px; line-height: 1.6; }
.empty-actions { display: flex; gap: 10px; margin-top: 8px; }

.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.search-results {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  padding: 16px;
  box-shadow: var(--shadow-sm);
  border: 1px solid var(--color-border);
  margin-bottom: 24px;
}

.search-results__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--color-border);
}

.search-results__info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--color-text-2);
}
.search-results__info strong { color: var(--color-primary); font-weight: 600; }

.result-list { display: flex; flex-direction: column; gap: 1px; }

.result-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background 0.1s;
}
.result-item:hover { background: var(--color-primary-soft); }

/* method-badge uses global styles from style.css */

.result-path {
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--color-text-1);
  font-weight: 500;
  flex-shrink: 0;
}

.result-summary {
  color: var(--color-text-3);
  font-size: 13px;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-source {
  font-size: 11px;
  color: var(--color-primary);
  background: var(--color-primary-soft);
  padding: 2px 8px;
  border-radius: 4px;
  flex-shrink: 0;
  font-weight: 500;
}

.result-arrow { color: var(--color-text-4); flex-shrink: 0; }
.result-empty { text-align: center; color: var(--color-text-4); padding: 28px 0; font-size: 13px; }
</style>
