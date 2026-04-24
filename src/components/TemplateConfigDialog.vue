<template>
  <el-dialog
    top="4vh"
    :model-value="store.showConfig"
    @update:model-value="val => !val && closeDialog()"
    title="代码模板配置"
    width="900px"
    :close-on-click-modal="false"
    class="tpl-cfg-dialog"
    destroy-on-close
  >
    <div class="cfg-layout">
      <!-- ===== 左侧：模板列表 ===== -->
      <div class="cfg-sidebar">
        <div class="cfg-sidebar__title">模板列表</div>

        <ul class="tpl-list">
          <li
            v-for="tpl in store.templates"
            :key="tpl.id"
            class="tpl-list__item"
            :class="{ active: selectedId === tpl.id }"
            @click="selectTemplate(tpl)"
          >
            <span class="tpl-list__name">{{ tpl.name }}</span>
            <el-icon class="tpl-list__arrow"><ArrowRight /></el-icon>
          </li>
          <li v-if="!store.templates.length" class="tpl-list__empty">暂无模板</li>
        </ul>

        <div class="cfg-sidebar__foot">
          <button class="side-btn" @click="addNew">
            <el-icon><Plus /></el-icon>新增模板
          </button>
          <button class="side-btn side-btn--ghost" @click="resetDefaults">
            <el-icon><RefreshLeft /></el-icon>恢复默认
          </button>
        </div>
      </div>

      <!-- ===== 右侧：编辑区 ===== -->
      <div class="cfg-editor" v-if="editing">
        <!-- 名称 + baseVar -->
        <div class="editor-row">
          <div class="editor-field">
            <label class="editor-label">模板名称</label>
            <el-input v-model="editing.name" placeholder="如：Axios 项目" />
          </div>
          <div class="editor-field editor-field--sm">
            <label class="editor-label">
              Base URL 变量名
              <el-tooltip placement="top">
                <template #content>
                  用于拼接接口 URL，如填写 <b>orderUrl</b><br>
                  生成代码为：<code>${orderUrl}{{path}}</code>
                </template>
                <el-icon class="help-icon"><QuestionFilled /></el-icon>
              </el-tooltip>
            </label>
            <el-input v-model="editing.baseVar" placeholder="如：baseUrl、orderUrl" />
          </div>
        </div>

        <!-- 模板内容 -->
        <div class="editor-field editor-field--grow">
          <label class="editor-label">
            模板内容
            <span class="editor-label__tip">点击下方变量可复制到剪贴板</span>
          </label>
          <textarea
            ref="textareaRef"
            v-model="editing.template"
            class="tpl-textarea"
            placeholder="在此输入代码模板..."
            spellcheck="false"
            @keydown.tab.prevent="insertTab"
          ></textarea>
        </div>

        <!-- 可用变量 -->
        <div class="vars-panel">
          <div class="vars-panel__title">可用变量</div>
          <div class="vars-grid">
            <div
              v-for="v in VARS"
              :key="v.key"
              class="var-chip"
              :title="`点击复制 ${v.key}`"
              @click="copyVar(v.key)"
            >
              <code class="var-chip__key">{{ v.key }}</code>
              <span class="var-chip__desc">{{ v.desc }}</span>
              <em class="var-chip__ex">{{ v.example }}</em>
            </div>
          </div>
        </div>

        <!-- 预览 -->
        <div class="preview-panel">
          <div class="preview-panel__title">
            预览效果
            <span class="preview-panel__sub">基于示例：POST /api/order/submit-after-sale</span>
          </div>
          <pre class="preview-code">{{ previewCode }}</pre>
        </div>

        <!-- 操作按钮 -->
        <div class="editor-footer">
          <button v-if="!isNew" class="footer-btn footer-btn--danger" @click="handleDelete">
            删除模板
          </button>
          <div style="display:flex;gap:8px;margin-left:auto">
            <button class="footer-btn footer-btn--ghost" @click="cancelEdit">取消</button>
            <button class="footer-btn footer-btn--primary" @click="handleSave">保存</button>
          </div>
        </div>
      </div>

      <!-- 未选择时的空状态 -->
      <div class="cfg-editor cfg-editor--empty" v-else>
        <el-icon :size="40" style="color: var(--color-text-4)"><Document /></el-icon>
        <p>从左侧选择模板进行编辑，或点击「新增模板」</p>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import {
  ArrowRight, Plus, RefreshLeft, QuestionFilled, Document,
} from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useTemplateStore } from '../store/useTemplateStore'
import { renderApiCode, SAMPLE_IFACE } from '../utils/templateRenderer'

const store = useTemplateStore()
const textareaRef = ref(null)

const selectedId = ref(null)
const isNew      = ref(false)
const editing    = ref(null)   // { id, name, baseVar, template }

// 可用变量说明
const VARS = [
  { key: '{{summary}}', desc: '接口说明',      example: '获取用户列表' },
  { key: '{{fnName}}',  desc: '自动函数名',    example: 'getUserList' },
  { key: '{{path}}',    desc: '接口路径',      example: '/api/user/list' },
  { key: '{{method}}',  desc: '小写请求方法',  example: 'get' },
  { key: '{{METHOD}}',  desc: '大写请求方法',  example: 'GET' },
  { key: '{{baseVar}}', desc: 'BaseURL变量名', example: 'baseUrl' },
  { key: '{{params}}',  desc: '函数参数名',    example: 'data / params / 空' },
  { key: '{{body}}',    desc: '请求体字段行',  example: 'data, / params, / 空' },
]

// 实时预览
const previewCode = computed(() => {
  if (!editing.value?.template) return '（请先填写模板内容）'
  try {
    return renderApiCode(editing.value, SAMPLE_IFACE)
  } catch {
    return '模板解析错误'
  }
})

function selectTemplate(tpl) {
  selectedId.value = tpl.id
  isNew.value = false
  editing.value = { ...tpl }
}

function addNew() {
  selectedId.value = null
  isNew.value = true
  editing.value = { id: '', name: '新模板', baseVar: 'baseUrl', template: '' }
}

function cancelEdit() {
  if (isNew.value) {
    editing.value = null
    isNew.value = false
  } else {
    // 还原到原始数据
    const orig = store.templates.find(t => t.id === selectedId.value)
    if (orig) editing.value = { ...orig }
  }
}

async function handleSave() {
  const { name, baseVar, template } = editing.value
  if (!name.trim())     return ElMessage.warning('请填写模板名称')
  if (!template.trim()) return ElMessage.warning('请填写模板内容')

  if (isNew.value) {
    const newId = store.addTemplate({ name, baseVar, template })
    selectedId.value = newId
    isNew.value = false
    // 同步 id
    const saved = store.templates.find(t => t.id === newId)
    if (saved) editing.value = { ...saved }
    ElMessage.success('模板已创建')
  } else {
    store.updateTemplate(selectedId.value, { name, baseVar, template })
    ElMessage.success('已保存')
  }
}

async function handleDelete() {
  try {
    await ElMessageBox.confirm(
      `确定删除「${editing.value.name}」模板吗？`,
      '删除确认',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
    store.deleteTemplate(selectedId.value)
    selectedId.value = null
    editing.value = null
    ElMessage.success('已删除')
  } catch {}
}

async function resetDefaults() {
  try {
    await ElMessageBox.confirm(
      '将恢复内置的 Axios 和 UniApp 默认模板，自定义模板会被清除。继续？',
      '恢复默认',
      { type: 'warning', confirmButtonText: '确认恢复', cancelButtonText: '取消' }
    )
    store.resetToDefaults()
    selectedId.value = null
    editing.value = null
    ElMessage.success('已恢复默认模板')
  } catch {}
}

function closeDialog() {
  store.showConfig = false
  editing.value = null
  selectedId.value = null
  isNew.value = false
}

// Tab 键在 textarea 中插入 2 个空格
function insertTab() {
  const el = textareaRef.value
  if (!el) return
  const s = el.selectionStart
  const e = el.selectionEnd
  editing.value.template =
    editing.value.template.substring(0, s) + '  ' + editing.value.template.substring(e)
  nextTick(() => { el.selectionStart = el.selectionEnd = s + 2 })
}

function copyVar(key) {
  navigator.clipboard.writeText(key).catch(() => {})
  ElMessage.success({ message: `${key} 已复制`, duration: 1200 })
}
</script>

<style>
.tpl-cfg-dialog .el-dialog__body { padding: 0 !important; }
.tpl-cfg-dialog .el-dialog__header { padding: 16px 20px 14px !important; }
</style>

<style scoped>
/* ===== 整体布局 ===== */
.cfg-layout {
  display: flex;
  /* 固定高度：弹窗内容区不依赖对话框自身滚动 */
  height: 760px;
  overflow: hidden;
}

/* ===== 左侧边栏（固定，不滚动） ===== */
.cfg-sidebar {
  width: 196px;
  flex-shrink: 0;
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  background: var(--color-surface-2);
}

.cfg-sidebar__title {
  padding: 14px 16px 8px;
  font-size: 10px;
  font-weight: 700;
  color: var(--color-text-4);
  text-transform: uppercase;
  letter-spacing: 1.4px;
  flex-shrink: 0;
}

/* 模板列表 - 独立滚动（左侧唯一可滚动区域） */
.tpl-list {
  list-style: none;
  margin: 0;
  padding: 0 6px;
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}

.tpl-list__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px 8px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-2);
  transition: background 0.15s;
  margin-bottom: 2px;
}

.tpl-list__item:hover { background: var(--color-surface-3); }
.tpl-list__item.active {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.tpl-list__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.tpl-list__arrow {
  font-size: 12px;
  color: var(--color-text-4);
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.15s;
}

.tpl-list__item.active .tpl-list__arrow,
.tpl-list__item:hover .tpl-list__arrow { opacity: 1; }

.tpl-list__empty {
  padding: 20px 12px;
  font-size: 12px;
  color: var(--color-text-4);
  text-align: center;
}

.cfg-sidebar__foot {
  padding: 8px;
  border-top: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex-shrink: 0;
}

.side-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 6px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text-2);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
  outline: none;
}

.side-btn:hover {
  background: var(--color-surface-2);
  border-color: var(--color-border-hover);
  color: var(--color-text-1);
}

.side-btn--ghost {
  background: transparent;
  border-color: transparent;
  color: var(--color-text-3);
}

.side-btn--ghost:hover {
  background: var(--color-surface-3);
  border-color: transparent;
}

/* ===== 右侧编辑区：本身不滚动，靠内部分区各自消化空间 ===== */
.cfg-editor {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 18px;
  overflow: hidden; /* 不产生外层滚动条 */
}

.cfg-editor--empty {
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--color-text-4);
  font-size: 13px;
}

.cfg-editor--empty p { margin: 0; }

/* 表单行（editor-row 内的水平 flex） */
.editor-row {
  display: flex;
  gap: 12px;
  flex-shrink: 0;
}

/* editor-field 在 editor-row 里是水平 flex-item，flex:1 表示水平均分 */
.editor-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.editor-field--sm { flex: 0 0 175px; }

/* 当 editor-field 作为 cfg-editor 列方向的直接子项时，固定高度，不撑大父容器 */
.editor-field--grow {
  flex-shrink: 0;
  flex-grow: 0;
}

.editor-label {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-2);
}

.editor-label__tip {
  font-size: 11px;
  font-weight: 400;
  color: var(--color-text-4);
}

.help-icon {
  font-size: 13px;
  color: var(--color-text-4);
  cursor: help;
}

.tpl-textarea {
  width: 100%;
  height: 200px;
  padding: 10px 13px;
  background: var(--color-code-bg);
  color: var(--color-text-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  line-height: 1.75;
  resize: none;
  overflow-y: auto;
  outline: none;
  transition: border-color 0.15s;
  box-sizing: border-box;
  flex-shrink: 0;
}
.tpl-textarea:focus { border-color: var(--color-primary); box-shadow: 0 0 0 2px var(--color-primary-muted); }
.tpl-textarea::placeholder { color: var(--color-text-4); }

/* 可用变量 */
.vars-panel { flex-shrink: 0; }

.vars-panel__title {
  font-size: 10px;
  font-weight: 700;
  color: var(--color-text-4);
  text-transform: uppercase;
  letter-spacing: 1.2px;
  margin-bottom: 6px;
}

/* 2×4 紧凑布局 */
.vars-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
}

.var-chip {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 6px 8px;
  background: var(--color-surface-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all 0.15s;
}

.var-chip:hover {
  border-color: var(--color-primary-muted);
  background: var(--color-primary-soft);
}

.var-chip__key {
  font-family: 'JetBrains Mono', monospace;
  font-size: 10.5px;
  color: var(--color-primary);
  font-weight: 600;
}

.var-chip__desc {
  font-size: 11px;
  color: var(--color-text-2);
  font-weight: 500;
}

.var-chip__ex {
  font-size: 10px;
  color: var(--color-text-4);
  font-style: normal;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 预览区：吃掉剩余所有空间，内部纵向可滚动 */
.preview-panel {
  flex: 1;
  min-height: 0;       /* 允许 flex 子项缩小到 0 以下 */
  display: flex;
  flex-direction: column;
}

.preview-panel__title {
  font-size: 10px;
  font-weight: 700;
  color: var(--color-text-4);
  text-transform: uppercase;
  letter-spacing: 1.2px;
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.preview-panel__sub {
  font-size: 10px;
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
  color: var(--color-text-4);
}

.preview-code {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 10px 13px;
  background: var(--color-code-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  line-height: 1.7;
  color: var(--color-text-2);
  white-space: pre;
  overflow: auto;
}

/* 底部操作栏：始终可见，固定高度，不参与 flex 伸缩 */
.editor-footer {
  display: flex;
  align-items: center;
  padding-top: 10px;
  border-top: 1px solid var(--color-border);
  flex-shrink: 0;
}

.footer-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 16px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  outline: none;
  transition: all 0.15s;
  border: 1px solid transparent;
  font-family: 'Inter', 'PingFang SC', sans-serif;
}

.footer-btn--primary {
  background: var(--color-primary);
  color: #fff;
  border-color: var(--color-primary);
}

.footer-btn--primary:hover { background: var(--color-primary-hover); }

.footer-btn--ghost {
  background: transparent;
  border-color: var(--color-border);
  color: var(--color-text-2);
}

.footer-btn--ghost:hover { background: var(--color-surface-2); }

.footer-btn--danger {
  background: transparent;
  border-color: transparent;
  color: var(--color-danger);
}

.footer-btn--danger:hover {
  background: rgba(245,108,108,0.1);
  border-color: rgba(245,108,108,0.25);
}
</style>
