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
          placeholder="https://example.com/swagger/index.html"
          clearable
        />
        <div class="form-tip">
          JSON 地址和 Swagger 网页地址都可以，填网页地址会自动识别出对应的文档
        </div>
        <div v-if="isResolved" class="form-resolved">
          <el-icon><Select /></el-icon>
          <span>已识别文档：{{ resolved.specUrl }}</span>
        </div>
      </el-form-item>

      <!-- 一个网页里挂了多份文档（如 v1/v2 并存）时才出现 -->
      <el-form-item v-if="isResolved && resolved.candidates.length > 1" label="选择文档">
        <el-select v-model="form.specUrl" style="width: 100%">
          <el-option
            v-for="c in resolved.candidates"
            :key="c.url"
            :label="c.name"
            :value="c.url"
          />
        </el-select>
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
import { ref, reactive, computed, watch } from 'vue'
import { UploadFilled, Select } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useSwaggerStore } from '../store/useSwaggerStore'
import { resolveSpecUrl } from '../utils/specResolver'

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
  url: '',        // 用户粘的地址，网页或 JSON 均可
  specUrl: '',    // 解析出的文档 JSON 地址，多文档时由用户在下拉里选
  fileContent: null,
})

// 上次解析结果。resolved.input 与当前 form.url 不一致时说明用户改过地址，需要重新解析
const resolved = ref(null)
const isResolved = computed(() => resolved.value && resolved.value.input === form.url)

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
  resolved.value = null
  form.specUrl = ''
  if (props.editData) {
    form.name = props.editData.name
    form.importType = props.editData.url ? 'url' : 'file'
    // 回填当初粘的网页地址；老数据没有 docsUrl，退回 JSON 地址
    form.url = props.editData.docsUrl || props.editData.url || ''
    if (props.editData.url) {
      form.specUrl = props.editData.url
      // 标记为已解析，用户不改地址就不会再发请求
      resolved.value = {
        input: form.url,
        specUrl: props.editData.url,
        docsUrl: props.editData.docsUrl || '',
        raw: null,
        candidates: [],
      }
    }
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
  form.specUrl = ''
  resolved.value = null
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
    // 粘的是网页地址就先解析出真正的文档地址；地址没变则复用上次结果，不重复请求
    if (form.importType === 'url' && !isResolved.value) {
      const r = await resolveSpecUrl(form.url)
      resolved.value = r
      form.specUrl = r.specUrl
      if (r.candidates.length > 1) {
        ElMessage.info(`该网页挂了 ${r.candidates.length} 份文档，请选择后再次确认`)
        return
      }
    }

    // 输入本身就是 JSON 时解析阶段已经下载过，直接复用，省一次请求
    const jsonData = form.importType === 'file' ? fileContent.value : (resolved.value?.raw ?? null)

    if (isEdit.value) {
      const patch = { name: form.name }
      if (form.importType === 'url') {
        patch.url = form.specUrl
        patch.docsUrl = resolved.value?.docsUrl || ''
      }
      store.updateSource(props.editData.id, patch)
      await store.refreshSource(props.editData.id, jsonData)
      ElMessage.success('更新成功')
    } else {
      await store.addSource({
        name: form.name,
        url: form.importType === 'url' ? form.specUrl : '',
        docsUrl: form.importType === 'url' ? (resolved.value?.docsUrl || '') : '',
        jsonData,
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
.form-resolved {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--color-success);
  word-break: break-all;
}
.upload-area {
  width: 100%;
}
</style>
