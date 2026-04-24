<template>
  <Teleport to="body">
    <div v-if="visible" class="find-bar">
      <input
        ref="inputRef"
        v-model="keyword"
        placeholder="查找..."
        @input="doFind"
        @keydown.enter.exact.prevent="findNext"
        @keydown.enter.shift.prevent="findPrev"
        @keydown.escape="close"
        spellcheck="false"
      />
      <span class="find-info" v-if="keyword">{{ current }}/{{ total }}</span>
      <button class="find-nav-btn" @click="findPrev" title="上一个 (Shift+Enter)">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M12 10L8 6L4 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button class="find-nav-btn" @click="findNext" title="下一个 (Enter)">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M4 6L8 10L12 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button class="find-close-btn" @click="close" title="关闭 (Esc)">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      </button>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'

const visible = ref(false)
const keyword = ref('')
const current = ref(0)
const total = ref(0)
const inputRef = ref(null)

const api = window.electronAPI

function open() {
  visible.value = true
  nextTick(() => {
    inputRef.value?.focus()
    inputRef.value?.select()
  })
}

function close() {
  visible.value = false
  keyword.value = ''
  current.value = 0
  total.value = 0
  api?.stopFind()
}

function doFind() {
  if (!keyword.value) {
    api?.stopFind()
    current.value = 0
    total.value = 0
    return
  }
  api?.findInPage(keyword.value)
}

function findNext() {
  if (!keyword.value) return
  api?.findInPage(keyword.value, { forward: true, findNext: true })
}

function findPrev() {
  if (!keyword.value) return
  api?.findInPage(keyword.value, { forward: false, findNext: true })
}

onMounted(() => {
  if (!api) return
  api.onOpenFindBar(() => open())
  api.onFindResult((result) => {
    current.value = result.activeMatchOrdinal
    total.value = result.matches
  })
})
</script>

<style scoped>
.find-bar {
  position: fixed;
  top: 8px;
  right: 12px;
  z-index: 99999;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
}

.find-bar input {
  width: 200px;
  height: 28px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0 8px;
  font-size: 13px;
  outline: none;
  background: var(--color-surface-2);
  color: var(--color-text-1);
}
.find-bar input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px var(--color-primary-muted);
}

.find-info {
  font-size: 12px;
  color: var(--color-text-3);
  min-width: 36px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-family: 'JetBrains Mono', monospace;
}

.find-nav-btn,
.find-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--color-text-3);
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
}
.find-nav-btn:hover,
.find-close-btn:hover {
  background: var(--color-surface-3);
  color: var(--color-text-1);
}
</style>
