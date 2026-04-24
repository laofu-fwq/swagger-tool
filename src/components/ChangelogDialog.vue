<template>
  <el-dialog
    :model-value="!!changelog"
    @update:model-value="val => !val && emit('close')"
    title="接口变更检测"
    width="680px"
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
        <div v-for="item in changelog.added" :key="item.method + item.path" class="change-item">
          <span :class="['method-badge', `method-${item.method.toLowerCase()}`]">{{ item.method }}</span>
          <span class="change-path">{{ item.path }}</span>
          <span class="change-summary">{{ item.summary }}</span>
        </div>
      </div>

      <!-- 删除 -->
      <div v-if="changelog.removed.length" class="change-section">
        <div class="section-label section-label--del">删除接口</div>
        <div v-for="item in changelog.removed" :key="item.method + item.path" class="change-item change-item--del">
          <span :class="['method-badge', `method-${item.method.toLowerCase()}`]">{{ item.method }}</span>
          <span class="change-path">{{ item.path }}</span>
          <span class="change-summary">{{ item.summary }}</span>
        </div>
      </div>

      <!-- 变更 -->
      <div v-if="changelog.modified.length" class="change-section">
        <div class="section-label section-label--mod">变更接口</div>
        <div v-for="item in changelog.modified" :key="item.method + item.path" class="change-item">
          <div class="change-item__header">
            <span :class="['method-badge', `method-${item.method.toLowerCase()}`]">{{ item.method }}</span>
            <span class="change-path">{{ item.path }}</span>
            <span class="change-summary">{{ item.summary }}</span>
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
.changelog-body { max-height: 500px; overflow-y: auto; }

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

.change-item { padding: 6px 8px; border-radius: var(--radius-sm); margin-bottom: 2px; transition: background 0.1s; }
.change-item:hover { background: var(--color-surface-2); }
.change-item, .change-item__header { display: flex; align-items: center; gap: 8px; }
.change-item__header { flex: 1; }
.change-item--del { opacity: 0.6; text-decoration: line-through; }

/* method-badge uses global styles */

.change-path { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: var(--color-text-1); font-weight: 500; flex-shrink: 0; }
.change-summary { font-size: 12px; color: var(--color-text-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
.change-details { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px 0 0 60px; }
.change-tag { font-size: 11px; color: var(--color-warning); background: rgba(230,162,60,0.12); border: 1px solid rgba(230,162,60,0.25); padding: 1px 8px; border-radius: 4px; font-weight: 500; }
</style>
