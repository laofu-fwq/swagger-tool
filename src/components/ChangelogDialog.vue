<template>
  <el-dialog
    :model-value="!!changelog"
    @update:model-value="val => !val && emit('close')"
    title="接口变更检测"
    width="840px"
    :close-on-click-modal="true"
    class="changelog-dialog"
    destroy-on-close
  >
    <div v-if="changelog" class="changelog-body">
      <div class="changelog-summary">
        <div class="summary-item summary-item--add" v-if="changelog.added.length">
          <span class="summary-dot"></span>
          新增 <strong>{{ changelog.added.length }}</strong> 个接口
        </div>
        <div class="summary-item summary-item--del" v-if="changelog.removed.length">
          <span class="summary-dot"></span>
          删除 <strong>{{ changelog.removed.length }}</strong> 个接口
        </div>
        <div class="summary-item summary-item--mod" v-if="changelog.modified.length">
          <span class="summary-dot"></span>
          变更 <strong>{{ changelog.modified.length }}</strong> 个接口
        </div>
        <div class="summary-item summary-item--ok">
          <span class="summary-dot"></span>
          未变 <strong>{{ changelog.unchanged }}</strong> 个
        </div>
      </div>

      <!-- 新增 -->
      <div v-if="changelog.added.length" class="change-section">
        <div class="section-label section-label--add">新增接口</div>
        <div v-for="item in changelog.added" :key="item.method + item.path" class="change-row">
          <span :class="['method-badge', `method-${item.method.toLowerCase()}`]">{{ item.method }}</span>
          <div class="change-main">
            <div class="change-path">{{ item.path }}</div>
            <div class="change-summary" v-if="item.summary" :title="item.summary">{{ item.summary }}</div>
          </div>
        </div>
      </div>

      <!-- 删除 -->
      <div v-if="changelog.removed.length" class="change-section">
        <div class="section-label section-label--del">删除接口</div>
        <div v-for="item in changelog.removed" :key="item.method + item.path" class="change-row change-row--del">
          <span :class="['method-badge', `method-${item.method.toLowerCase()}`]">{{ item.method }}</span>
          <div class="change-main">
            <div class="change-path">{{ item.path }}</div>
            <div class="change-summary" v-if="item.summary" :title="item.summary">{{ item.summary }}</div>
          </div>
        </div>
      </div>

      <!-- 变更 -->
      <div v-if="changelog.modified.length" class="change-section">
        <div class="section-label section-label--mod">变更接口</div>
        <div class="change-row change-row--mod change-row--head">
          <span></span>
          <span>接口</span>
          <span>变更内容</span>
        </div>
        <div
          v-for="item in changelog.modified"
          :key="item.method + item.path"
          class="change-row change-row--mod"
        >
          <span :class="['method-badge', `method-${item.method.toLowerCase()}`]">{{ item.method }}</span>
          <div class="change-main">
            <div class="change-path">{{ item.path }}</div>
            <div class="change-summary" v-if="item.summary" :title="item.summary">{{ item.summary }}</div>
          </div>
          <div class="change-details">
            <span v-for="(c, i) in item.changes" :key="i" class="change-tag">{{ c }}</span>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <el-button type="primary" @click="emit('close')">知道了</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
defineProps({
  changelog: { type: Object, default: null },
})
const emit = defineEmits(['close'])
</script>

<style scoped>
/* overflow-x:hidden 是兜底：列宽已由 grid 固定，任何超长内容都应在列内折行，
   不该把整个列表横向推走 */
.changelog-body { max-height: 520px; overflow-y: auto; overflow-x: hidden; }

.changelog-summary {
  display: flex; gap: 16px; padding: 10px 14px; background: var(--color-surface-2);
  border-radius: var(--radius-md); margin-bottom: 16px; flex-wrap: wrap;
}
.summary-item { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--color-text-2); }
.summary-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.summary-item--add .summary-dot { background: var(--color-success); }
.summary-item--del .summary-dot { background: var(--color-danger); }
.summary-item--mod .summary-dot { background: var(--color-warning); }
.summary-item--ok .summary-dot  { background: var(--color-text-4); }
.summary-item strong { font-weight: 600; color: var(--color-text-1); font-variant-numeric: tabular-nums; }

.change-section { margin-bottom: 14px; }
.section-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; padding: 5px 0; border-bottom: 1px solid var(--color-border); margin-bottom: 6px; }
.section-label--add { color: var(--color-success); }
.section-label--del { color: var(--color-danger); }
.section-label--mod { color: var(--color-warning); }

/* 表格式定宽分栏：每列宽度固定，内容超出在本列内折行，不互相挤压。
   minmax(0,1fr) 里的 0 是必须的——默认 min-width:auto 会让长路径撑破列宽。 */
.change-row {
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr);
  gap: 2px 10px;
  align-items: start;
  padding: 7px 8px;
  border-radius: var(--radius-sm);
  margin-bottom: 2px;
  transition: background 0.1s;
}
.change-row:hover { background: var(--color-surface-2); }
.change-row--mod { grid-template-columns: 60px minmax(0, 1fr) 220px; }
.change-row--del { opacity: 0.6; text-decoration: line-through; }

.change-row--head {
  padding-top: 0; padding-bottom: 5px; margin-bottom: 4px;
  font-size: 11px; color: var(--color-text-4); letter-spacing: 0.02em;
  border-bottom: 1px dashed var(--color-border);
}
.change-row--head:hover { background: transparent; }

.change-main { min-width: 0; }

/* 路径是识别接口的关键（尾段尤其重要），在列宽内折行，绝不截断 */
.change-path {
  font-family: var(--font-mono); font-size: 12px; color: var(--color-text-1);
  font-weight: 500; word-break: break-all; line-height: 1.6;
}
/* 摘要是次要信息，单行超出省略，完整内容看 title */
.change-summary {
  font-size: 12px; color: var(--color-text-3); line-height: 1.6;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

.change-details {
  display: flex; flex-wrap: wrap; gap: 4px;
  align-content: flex-start; min-width: 0;
}
.change-tag {
  font-size: 11px; color: var(--color-warning); background: rgba(230,162,60,0.12);
  border: 1px solid rgba(230,162,60,0.25); padding: 1px 8px; border-radius: 4px;
  font-weight: 500; line-height: 1.6;
  /* 变更描述可能很长（如 summary: "旧文案" → "新文案"），要能在列宽内整段折行 */
  max-width: 100%; word-break: break-word;
}
</style>
