<template>
  <div
    class="system-card"
    :class="{
      'system-card--list': isListView,
      'system-card--error': source.error,
      'system-card--loading': source.loading,
    }"
    @contextmenu.prevent="showContextMenu"
    @click="handleEnter"
  >
    <!-- 拖拽把手 -->
    <div class="drag-handle" @click.stop title="拖拽排序">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <circle cx="4" cy="3" r="1.2" fill="currentColor"/>
        <circle cx="10" cy="3" r="1.2" fill="currentColor"/>
        <circle cx="4" cy="7" r="1.2" fill="currentColor"/>
        <circle cx="10" cy="7" r="1.2" fill="currentColor"/>
        <circle cx="4" cy="11" r="1.2" fill="currentColor"/>
        <circle cx="10" cy="11" r="1.2" fill="currentColor"/>
      </svg>
    </div>

    <!-- 卡片头 -->
    <div class="card-header">
      <div class="card-icon-wrap" :class="isFileSource ? 'card-icon-wrap--file' : 'card-icon-wrap--url'">
        <el-icon :size="18"><component :is="isFileSource ? Document : Connection" /></el-icon>
      </div>
      <div class="card-title-wrap">
        <div class="card-name-row">
          <span class="card-name" :title="source.name">{{ source.name }}</span>
          <span class="source-type-badge" :class="isFileSource ? 'badge--file' : 'badge--url'">
            {{ isFileSource ? '文件' : 'URL' }}
          </span>
        </div>
        <span v-if="source.data?.title && source.data.title !== source.name"
          class="card-sys-title">{{ source.data.title }}</span>
      </div>
      <div class="card-status">
        <el-tag v-if="source.error" type="danger" size="small" effect="light">失败</el-tag>
        <el-tag v-else-if="source.loading" type="info" size="small" effect="light">
          <el-icon class="is-loading" style="margin-right:3px"><Loading /></el-icon>加载中
        </el-tag>
        <el-tag v-else-if="source.data" type="success" size="small" effect="light">
          {{ interfaceCount }} 个接口
        </el-tag>
      </div>
    </div>

    <!-- 卡片体 -->
    <div class="card-body">
      <div v-if="source.error" class="state-msg state-msg--error">
        <el-icon><WarningFilled /></el-icon>
        <span>{{ source.error }}</span>
      </div>
      <div v-else-if="source.loading" class="state-msg">
        <span>正在加载数据...</span>
      </div>
      <div v-else-if="!source.data" class="state-msg">
        <span>点击刷新加载数据</span>
      </div>
      <div v-else class="card-info">
        <!-- 有 Swagger 网页地址就显示网页地址并可点击跳浏览器，没有则退回显示文档 JSON 地址 -->
        <div
          v-if="source.docsUrl"
          class="info-url info-url--link"
          :title="`点击在浏览器打开：${source.docsUrl}\n文档地址：${source.url}`"
          @click.stop="handleOpenDocs"
        >
          <el-icon><Link /></el-icon>
          <span>{{ source.docsUrl }}</span>
        </div>
        <div class="info-url" v-else-if="source.url" :title="source.url">
          <el-icon><Link /></el-icon>
          <span>{{ source.url }}</span>
        </div>
        <div class="info-file" v-else>
          <el-icon><Document /></el-icon>
          <span>本地文件导入（重新导入请右键编辑）</span>
        </div>
        <div class="tag-chips" v-if="tagNames.length">
          <span
            v-for="tag in tagNames.slice(0, 4)"
            :key="tag"
            class="tag-chip"
            :title="tag"
          >{{ tag }}</span>
          <span v-if="tagNames.length > 4" class="tag-more">+{{ tagNames.length - 4 }}</span>
        </div>
      </div>
    </div>

    <!-- 卡片底部 -->
    <div class="card-footer" @click.stop>
      <div class="update-time">
        <el-icon><Clock /></el-icon>
        <span>{{ formatTime(source.updatedAt) }}</span>
      </div>
      <div class="card-actions">
        <el-tooltip :content="isFileSource ? '文件导入，请右键编辑以更新' : '刷新数据'" placement="top">
          <el-button
            size="small"
            :icon="isFileSource ? Document : Refresh"
            circle
            :loading="source.loading"
            :disabled="isFileSource"
            @click.stop="handleRefresh"
          />
        </el-tooltip>
        <el-button
          size="small"
          type="primary"
          :disabled="!source.data && !source.loading"
          @click.stop="handleEnter"
        >
          进入
          <el-icon class="el-icon--right"><ArrowRight /></el-icon>
        </el-button>
      </div>
    </div>

    <!-- 右键菜单 -->
    <Teleport to="body">
      <div
        v-if="contextMenuVisible"
        class="ctx-menu"
        :style="{ top: contextMenuY + 'px', left: contextMenuX + 'px' }"
        @click.stop
      >
        <div class="ctx-menu__item" @click="handleContextEdit">
          <el-icon><Edit /></el-icon>编辑
        </div>
        <div
          class="ctx-menu__item"
          :class="{ 'ctx-menu__item--disabled': isFileSource }"
          @click="!isFileSource && handleContextRefresh()"
        >
          <el-icon><Refresh /></el-icon>
          刷新{{ isFileSource ? '（文件导入不支持）' : '' }}
        </div>
        <div class="ctx-menu__divider"></div>
        <div class="ctx-menu__item ctx-menu__item--danger" @click="handleContextDelete">
          <el-icon><Delete /></el-icon>删除
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import {
  Connection, WarningFilled, Loading, Link,
  Clock, Refresh, ArrowRight, Edit, Delete, Document,
} from '@element-plus/icons-vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { useSwaggerStore } from '../store/useSwaggerStore'

const props = defineProps({
  source: { type: Object, required: true },
  isListView: { type: Boolean, default: false },
})
const emit = defineEmits(['edit'])

const router = useRouter()
const store = useSwaggerStore()
const contextMenuVisible = ref(false)
const contextMenuX = ref(0)
const contextMenuY = ref(0)

const interfaceCount = computed(() => props.source.data?.interfaces?.length || 0)
const tagNames = computed(() => props.source.data?.tags?.map((t) => t.name) || [])
// 没有 URL 的数据源是通过文件导入的，不支持自动刷新
const isFileSource = computed(() => !props.source.url)

function formatTime(iso) {
  if (!iso) return '从未更新'
  const d = new Date(iso)
  const diff = Date.now() - d
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function handleEnter() {
  if (!props.source.data && !props.source.loading) return
  router.push(`/detail/${props.source.id}`)
}

// main.js 的 setWindowOpenHandler 会拦下 http 链接转交系统浏览器，这里不用额外处理
function handleOpenDocs() {
  window.open(props.source.docsUrl, '_blank')
}

async function handleRefresh() {
  const result = await store.refreshSource(props.source.id)
  if (result?.isFileSource) {
    ElMessage({
      message: '文件导入的数据源无法自动刷新，请点击"编辑"重新上传文件',
      type: 'info',
      duration: 3000,
    })
  }
}

function showContextMenu(e) {
  contextMenuX.value = Math.min(e.clientX, window.innerWidth - 140)
  contextMenuY.value = Math.min(e.clientY, window.innerHeight - 130)
  contextMenuVisible.value = true
}

function hideContextMenu() {
  contextMenuVisible.value = false
}

function handleContextEdit() {
  hideContextMenu()
  emit('edit', props.source)
}

async function handleContextRefresh() {
  hideContextMenu()
  const result = await store.refreshSource(props.source.id)
  if (result?.isFileSource) {
    ElMessage.info('文件导入的数据源无法自动刷新，请点击"编辑"重新上传文件')
  } else {
    ElMessage.success('刷新成功')
  }
}

async function handleContextDelete() {
  hideContextMenu()
  try {
    await ElMessageBox.confirm(
      `确定删除「${props.source.name}」吗？此操作不可撤销。`,
      '删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
    )
    store.deleteSource(props.source.id)
    ElMessage.success('已删除')
  } catch {}
}

onMounted(() => document.addEventListener('click', hideContextMenu))
onBeforeUnmount(() => document.removeEventListener('click', hideContextMenu))
</script>

<style scoped>
.system-card {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  padding: 18px;
  cursor: pointer;
  transition: transform 0.2s var(--ease-out), box-shadow 0.2s var(--ease-out), border-color 0.2s;
  display: flex;
  flex-direction: column;
  gap: 12px;
  user-select: none;
  position: relative;
  box-shadow: var(--shadow-xs);
  min-height: 160px;
}

.system-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-hover), 0 0 0 1px var(--color-primary-muted);
  border-color: transparent;
}

.system-card:active { transform: translateY(0) scale(0.99); }

.system-card--error { border-color: rgba(245,108,108,0.3); }
.system-card--list { flex-direction: row; align-items: center; min-height: auto; }
.system-card--list .card-body { flex: 1; }

.drag-handle {
  position: absolute;
  top: 10px;
  left: 10px;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-4);
  cursor: grab;
  border-radius: 4px;
  opacity: 0;
  z-index: 1;
  transition: opacity 0.15s;
}
.drag-handle:active { cursor: grabbing; }
.system-card:hover .drag-handle { opacity: 1; }
.drag-handle:hover { background: var(--color-primary-soft); color: var(--color-primary); }

.card-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding-left: 18px;
}

.card-icon-wrap {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  flex-shrink: 0;
}
.card-icon-wrap--url { background: var(--color-primary-soft); color: var(--color-primary); }
.card-icon-wrap--file { background: rgba(103,194,58,0.12); color: var(--color-success); }

.card-title-wrap { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.card-name-row { display: flex; align-items: center; gap: 6px; min-width: 0; }

.card-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  letter-spacing: -0.01em;
  flex: 1;
  min-width: 0;
}

.source-type-badge {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 4px;
  letter-spacing: 0.02em;
  border: 1px solid var(--color-border);
  background: var(--color-surface-2);
  color: var(--color-text-3);
}
.badge--url { color: var(--color-primary); border-color: var(--color-primary-muted); background: var(--color-primary-soft); }
.badge--file { color: var(--color-success); border-color: rgba(103,194,58,0.25); background: rgba(103,194,58,0.1); }

.card-sys-title {
  font-size: 12px;
  color: var(--color-text-4);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-status { flex-shrink: 0; }

.card-body { min-height: 40px; }

.state-msg {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--color-text-4);
  font-size: 12px;
}
.state-msg--error { color: var(--color-danger); }

.card-info { display: flex; flex-direction: column; gap: 8px; }

.info-url {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--color-text-4);
  overflow: hidden;
}
.info-url span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* 可点击跳浏览器的网页地址 */
.info-url--link {
  cursor: pointer;
  color: var(--color-primary);
  transition: opacity 0.15s;
  width: fit-content;
  max-width: 100%;
}
.info-url--link:hover { opacity: 0.75; }
.info-url--link:hover span { text-decoration: underline; }

.info-file {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--color-success);
  opacity: 0.8;
}

.tag-chips { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }

.tag-chip {
  font-size: 11px;
  color: var(--color-text-3);
  border: 1px solid var(--color-border);
  background: transparent;
  border-radius: 4px;
  padding: 1px 7px;
  max-width: 84px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
  transition: background 0.15s, border-color 0.15s;
}
.tag-chip:hover {
  background: var(--color-primary-soft);
  border-color: var(--color-primary-muted);
  color: var(--color-primary);
}

.tag-more { font-size: 11px; color: var(--color-text-4); }

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
  margin-top: auto;
}

.update-time {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--color-text-4);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.update-time .el-icon { font-size: 14px; }

.card-actions { display: flex; align-items: center; gap: 6px; }

.ctx-menu {
  position: fixed;
  background: var(--color-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 4px;
  box-shadow: var(--shadow-lg);
  z-index: 9999;
  min-width: 140px;
}

.ctx-menu__item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  cursor: pointer;
  font-size: 13px;
  color: var(--color-text-2);
  border-radius: var(--radius-sm);
  transition: background 0.1s;
  font-weight: 500;
}
.ctx-menu__item:hover { background: var(--color-primary-soft); color: var(--color-primary); }
.ctx-menu__item--danger { color: var(--color-danger); }
.ctx-menu__item--danger:hover { background: rgba(245,108,108,0.12); color: var(--color-danger); }
.ctx-menu__item--disabled { color: var(--color-text-4); cursor: not-allowed; opacity: 0.5; }
.ctx-menu__item--disabled:hover { background: transparent; }
.ctx-menu__divider { height: 1px; background: var(--color-border); margin: 3px 0; }
</style>
