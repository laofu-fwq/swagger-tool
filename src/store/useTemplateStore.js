import { defineStore } from 'pinia'
import { ref } from 'vue'

const STORAGE_KEY = 'swagger-code-templates'

export const DEFAULT_TEMPLATES = [
  {
    id: 'tpl-axios',
    name: 'Axios 项目',
    baseVar: 'baseUrl',
    template:
      '// {{summary}}\n' +
      'export const {{fnName}}Api = ({{params}}) => {\n' +
      '  return request({\n' +
      '    url: `${{{baseVar}}}{{path}}`,\n' +
      "    method: '{{method}}',\n" +
      '    {{body}}\n' +
      '  })\n' +
      '}',
  },
  {
    id: 'tpl-uniapp',
    name: 'UniApp http',
    baseVar: 'baseUrl',
    template:
      '// {{summary}}\n' +
      'export const {{fnName}}Api = ({{params}}) => {\n' +
      '  return http({\n' +
      "    method: '{{METHOD}}',\n" +
      '    url: `${{{baseVar}}}{{path}}`,\n' +
      '    {{body}}\n' +
      '  })\n' +
      '}',
  },
]

export const useTemplateStore = defineStore('codeTemplates', () => {
  let initial
  try { initial = JSON.parse(localStorage.getItem(STORAGE_KEY)) } catch {}
  const templates  = ref(initial || DEFAULT_TEMPLATES.map(t => ({ ...t })))
  const showConfig = ref(false)

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates.value))
  }

  function addTemplate(tpl) {
    const newTpl = { ...tpl, id: `tpl-${Date.now()}` }
    templates.value = [...templates.value, newTpl]
    persist()
    return newTpl.id
  }

  function updateTemplate(id, data) {
    templates.value = templates.value.map(t => t.id === id ? { ...t, ...data } : t)
    persist()
  }

  function deleteTemplate(id) {
    templates.value = templates.value.filter(t => t.id !== id)
    persist()
  }

  function resetToDefaults() {
    templates.value = DEFAULT_TEMPLATES.map(t => ({ ...t }))
    persist()
  }

  return { templates, showConfig, addTemplate, updateTemplate, deleteTemplate, resetToDefaults }
})
