<template>
  <el-table
    :data="fields"
    size="small"
    class="field-table"
    row-key="name"
    :tree-props="{ children: 'children' }"
  >
    <el-table-column label="字段名" prop="name" min-width="120">
      <template #default="{ row }">
        <code class="field-name">{{ row.name }}</code>
        <el-tag v-if="row.required" type="danger" size="small" class="req-tag">必填</el-tag>
      </template>
    </el-table-column>
    <el-table-column label="类型" prop="type" width="130">
      <template #default="{ row }">
        <code class="field-type">{{ row.type }}</code>
      </template>
    </el-table-column>
    <el-table-column label="说明" prop="description">
      <template #default="{ row }">
        <span class="field-desc">{{ row.description || '-' }}</span>
      </template>
    </el-table-column>
    <el-table-column label="示例" prop="example" width="100">
      <template #default="{ row }">
        <span class="field-example">{{ row.example !== '' && row.example !== undefined ? row.example : '-' }}</span>
      </template>
    </el-table-column>
  </el-table>
</template>

<script setup>
defineProps({
  fields: { type: Array, default: () => [] },
})
</script>

<style scoped>
.field-table {
  width: 100%;
  font-size: 12.5px;
}

.field-name {
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 600;
}

.req-tag {
  margin-left: 4px;
  vertical-align: middle;
}

.field-type {
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  color: var(--color-success);
  font-size: 12px;
  font-weight: 500;
}

.field-desc {
  color: var(--color-text-2);
  font-size: 12.5px;
}

.field-example {
  color: var(--color-text-3);
  font-size: 11.5px;
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
}
</style>
