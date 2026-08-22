<template>
  <div class="jv">
    <div
      v-for="(ln, i) in lines"
      v-show="!hiddenLines.has(i)"
      :key="i"
      class="jv-row"
      @click="onRowClick($event, i)"
    >
      <span
        class="jv-fold"
        :class="{ 'is-foldable': folds.has(i), 'is-collapsed': collapsed.has(i) }"
        @click.stop="toggle(i)"
      >
        <svg v-if="folds.has(i)" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2.5 3.5L5 6.5L7.5 3.5" stroke="currentColor" stroke-width="1.6"
                fill="none" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
      <span class="jv-code" v-html="renderRow(i)"></span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({
  text: { type: String, default: '' },
})

// 已折叠的「起始行」下标。默认空集合 = 全部展开
const collapsed = ref(new Set())

const lines = computed(() => (props.text || '').split('\n'))

// 换了接口/换了数据就重置折叠状态，回到全部展开
watch(() => props.text, () => { collapsed.value = new Set() })

/**
 * 扫描每一行，得到：
 *   folds    起始行 -> { end } 可折叠区间（单行内闭合的 {} [] 不算）
 *   comments 每行 // 注释的起始位置，-1 表示没有
 * 括号计数会跳过字符串字面量内部，所以值里带 "https://x" 之类不会误判。
 */
const scanned = computed(() => {
  const stack = []
  const folds = new Map()
  const comments = []

  lines.value.forEach((line, i) => {
    let inStr = false
    let cIdx = -1
    for (let c = 0; c < line.length; c++) {
      const ch = line[c]
      if (inStr) {
        if (ch === '\\') c++
        else if (ch === '"') inStr = false
        continue
      }
      if (ch === '"') { inStr = true; continue }
      if (ch === '/' && line[c + 1] === '/') { cIdx = c; break }
      if (ch === '{' || ch === '[') stack.push(i)
      else if (ch === '}' || ch === ']') {
        const open = stack.pop()
        if (open !== undefined && open !== i) folds.set(open, { end: i })
      }
    }
    comments.push(cIdx)
  })

  return { folds, comments }
})

const folds = computed(() => scanned.value.folds)
const comments = computed(() => scanned.value.comments)

const hiddenLines = computed(() => {
  const hidden = new Set()
  for (const i of collapsed.value) {
    const f = folds.value.get(i)
    if (!f) continue
    for (let k = i + 1; k <= f.end; k++) hidden.add(k)
  }
  return hidden
})

function toggle(i) {
  if (!folds.value.has(i)) return
  const next = new Set(collapsed.value)
  if (next.has(i)) next.delete(i)
  else next.add(i)
  collapsed.value = next
}

// 点折叠后的省略号也能展开，其余位置不拦截（保证还能正常选中复制文本）
function onRowClick(e, i) {
  if (e.target.classList?.contains('jv-ph')) toggle(i)
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 只对代码部分做高亮，注释部分单独包，避免值里的 // 被当成注释 */
function highlightCode(s) {
  return esc(s)
    .replace(/("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")\s*:/g, '<span class="jc-key">$1</span>:')
    .replace(/:\s*("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")/g, ': <span class="jc-string">$1</span>')
    .replace(/:\s*(\b(?:true|false)\b)/g, ': <span class="jc-bool">$1</span>')
    .replace(/:\s*(\bnull\b)/g, ': <span class="jc-null">$1</span>')
    .replace(/:\s*(-?\d+\.?\d*)/g, ': <span class="jc-number">$1</span>')
}

function highlightLine(raw, cIdx) {
  if (cIdx < 0) return highlightCode(raw)
  return highlightCode(raw.slice(0, cIdx)) + `<span class="jc-comment">${esc(raw.slice(cIdx))}</span>`
}

function renderRow(i) {
  const html = highlightLine(lines.value[i], comments.value[i])
  if (!collapsed.value.has(i)) return html

  // 折叠时把闭合行接到起始行后面，形如：  "user": { ⋯ }, // 用户信息
  const end = folds.value.get(i).end
  const endRaw = lines.value[end]
  const endCIdx = comments.value[end]
  const code = (endCIdx < 0 ? endRaw : endRaw.slice(0, endCIdx)).trim()
  const comment = endCIdx < 0 ? '' : endRaw.slice(endCIdx)
  const tail = highlightCode(code)
    + (comment ? ` <span class="jc-comment">${esc(comment)}</span>` : '')

  return `${html}<span class="jv-ph">⋯</span>${tail}`
}
</script>

<style scoped>
.jv {
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.75;
  color: var(--color-text-2);
}

/* max-content 让长行把容器撑出横向滚动条（而不是被 flex 压缩截断），
   min-width:100% 保证短行的 hover 底色也铺满整行宽度。
   右侧留白是给浮动的「复制」按钮避让，原先由 .json-preview pre 的 padding-right 负责。 */
.jv-row {
  display: flex;
  align-items: flex-start;
  width: max-content;
  min-width: 100%;
  padding-right: 40px;
}
.jv-row:hover { background: var(--color-primary-soft); }

.jv-fold {
  flex: 0 0 14px;
  width: 14px;
  height: 21px;              /* 与 line-height 对齐，保证箭头居中 */
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-4);
  user-select: none;
}
.jv-fold.is-foldable { cursor: pointer; }
.jv-fold.is-foldable:hover { color: var(--color-primary); }
.jv-fold svg { transition: transform 0.15s var(--ease-out); }
.jv-fold.is-collapsed svg { transform: rotate(-90deg); }

.jv-code { white-space: pre; }

/* 折叠占位符 */
.jv-ph {
  display: inline-block;
  margin: 0 4px;
  padding: 0 5px;
  border-radius: 3px;
  background: var(--color-surface-3);
  color: var(--color-text-3);
  cursor: pointer;
  line-height: 1.3;
  vertical-align: middle;
}
.jv-ph:hover { background: var(--color-primary-muted); color: var(--color-primary); }

/* 语法配色 */
.jv :deep(.jc-key)     { color: var(--color-code-key); }
.jv :deep(.jc-string)  { color: var(--color-code-string); }
.jv :deep(.jc-number)  { color: var(--color-code-number); }
.jv :deep(.jc-bool)    { color: var(--color-code-bool); }
.jv :deep(.jc-null)    { color: var(--color-code-null); }
.jv :deep(.jc-comment) {
  color: var(--color-code-comment);
  font-style: normal;
  font-family: var(--font-sans);
  font-size: 12px;
  opacity: 0.85;
}
</style>
