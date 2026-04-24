<template>
  <el-dialog
    v-model="visible"
    :title="isEdit ? '编辑数据源' : '新增数据源'"
    width="520px"
    destroy-on-close
    @close="handleClose"
  >
    <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
      <el-form-item label="名称" prop="name">
        <el-input v-model="form.name" placeholder="请输入系统名称，如：用户中心" />
      </el-form-item>

      <el-form-item label="导入方式" prop="importType">
        <el-radio-group v-model="form.importType" @change="onImportTypeChange">
          <el-radio value="url">URL 地址</el-radio>
          <el-radio value="file">JSON 文件</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item v-if="form.importType === 'url'" label="SwaggerURL" prop="url">
        <el-input
          v-model="form.url"
          placeholder="https://example.com/v2/api-docs"
          clearable
        />
        <div class="form-tip">支持 Swagger 2.0 / OpenAPI 3.0 的 JSON 地址</div>
      </el-form-item>

      <el-form-item v-if="form.importType === 'file'" label="JSON 文件" prop="fileContent">
        <el-upload
          class="upload-area"
          drag
          :auto-upload="false"
          accept=".json"
          :limit="1"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          :file-list="fileList"
        >
          <el-icon class="el-icon--upload"><upload-filled /></el-icon>
          <div class="el-upload__text">拖拽或 <em>点击上传</em> JSON 文件</div>
          <template #tip>
            <div class="el-upload__tip">支持 Swagger 2.0 / OpenAPI 3.0 格式</div>
          </template>
        </el-upload>
        <div v-if="fileError" class="form-error">{{ fileError }}</div>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="handleClose">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        {{ isEdit ? '保存' : '确认导入' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import { UploadFilled } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useSwaggerStore } from '../store/useSwaggerStore'

const props = defineProps({
  modelValue: Boolean,
  editData: { type: Object, default: null },
})
const emit = defineEmits(['update:modelValue', 'success'])

const store = useSwaggerStore()
const formRef = ref(null)
const submitting = ref(false)
const fileList = ref([])
const fileContent = ref(null)
const fileError = ref('')

const isEdit = ref(false)

const form = reactive({
  name: '',
  importType: 'url',
  url: '',
  fileContent: null,
})

const rules = {
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  url: [
    {
      validator: (rule, value, callback) => {
        if (form.importType === 'url' && !value) {
          callback(new Error('请输入 Swagger URL'))
        } else {
          callback()
        }
      },
      trigger: 'blur',
    },
  ],
  fileContent: [
    {
      validator: (rule, value, callback) => {
        if (form.importType === 'file' && !fileContent.value) {
          callback(new Error('请上传 JSON 文件'))
        } else {
          callback()
        }
      },
      trigger: 'change',
    },
  ],
}

const visible = ref(false)

watch(
  () => props.modelValue,
  (val) => {
    visible.value = val
    if (val) initForm()
  }
)

watch(visible, (val) => {
  if (!val) emit('update:modelValue', false)
})

function initForm() {
  isEdit.value = !!props.editData
  fileList.value = []
  fileContent.value = null
  fileError.value = ''
  if (props.editData) {
    form.name = props.editData.name
    form.importType = props.editData.url ? 'url' : 'file'
    form.url = props.editData.url || ''
  } else {
    form.name = ''
    form.importType = 'url'
    form.url = ''
  }
}

function onImportTypeChange() {
  fileList.value = []
  fileContent.value = null
  fileError.value = ''
  form.url = ''
}

function handleFileChange(file) {
  fileError.value = ''
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      fileContent.value = JSON.parse(e.target.result)
      fileError.value = ''
    } catch {
      fileContent.value = null
      fileError.value = 'JSON 格式错误，请检查文件内容'
    }
  }
  reader.readAsText(file.raw)
}

function handleFileRemove() {
  fileContent.value = null
  fileError.value = ''
}

async function handleSubmit() {
  await formRef.value.validate()
  if (form.importType === 'file' && !fileContent.value) {
    fileError.value = '请上传有效的 JSON 文件'
    return
  }
  submitting.value = true
  try {
    if (isEdit.value) {
      const patch = { name: form.name }
      if (form.importType === 'url') patch.url = form.url
      store.updateSource(props.editData.id, patch)
      await store.refreshSource(
        props.editData.id,
        form.importType === 'file' ? fileContent.value : null
      )
      ElMessage.success('更新成功')
    } else {
      await store.addSource({
        name: form.name,
        url: form.importType === 'url' ? form.url : '',
        jsonData: form.importType === 'file' ? fileContent.value : null,
      })
      ElMessage.success('添加成功')
    }
    emit('success')
    handleClose()
  } catch (e) {
    ElMessage.error(e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

function handleClose() {
  visible.value = false
}
</script>

<style scoped>
.form-tip {
  font-size: 12px;
  color: var(--color-text-3);
  margin-top: 4px;
  line-height: 1.5;
}
.form-error {
  color: var(--color-danger);
  font-size: 12px;
  margin-top: 4px;
}
.upload-area {
  width: 100%;
}
</style>
