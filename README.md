# Swagger 接口管理工具

一款面向前端/后端开发者的 Swagger API 接口管理桌面工具，支持接口浏览、代码导出、Mock 数据生成、变更检测等功能。

## 功能特性

### 数据源管理
- 支持通过 URL 或 JSON 文件导入 Swagger 2.0 / OpenAPI 3.0 接口文档
- 多数据源管理，支持拖拽排序
- 一键刷新，自动检测接口变更（新增/删除/修改）

### 接口浏览
- 按分组筛选，左侧目录点击锚点跳转
- 全局搜索，跨数据源检索接口，点击直达目标接口
- 分页加载，大量接口流畅浏览
- 入参/出参 JSON 预览，带中文注释和语法高亮
- 字段表格视图，展示字段名、类型、描述、是否必填

### 代码导出
- 内置 Axios、UniApp 代码模板
- 支持自定义模板，变量占位符实时预览
- 一键复制接口路径

### 开发辅助
- **Mock 数据生成** — 根据字段类型智能生成随机数据
- **接口收藏** — 标记常用接口，快速筛选
- **变更检测** — 刷新后自动对比，高亮新增/删除/变更的接口
- **页面内搜索** — Ctrl+F 查找接口字段内容

### 体验
- 深色/浅色双主题，独立调校
- 配置导入/导出，方便团队共享
- Electron 桌面应用，跨域无限制

## 技术栈

| 技术 | 用途 |
|------|------|
| Vue 3 | 前端框架 |
| Pinia | 状态管理 |
| Vue Router | 路由 |
| Element Plus | UI 组件库 |
| IndexedDB (idb) | 大数据持久化 |
| Electron | 桌面应用打包 |
| Vite | 构建工具 |

## 项目结构

```
src/
├── components/
│   ├── TopBar.vue              # 顶部导航栏
│   ├── SystemCard.vue          # 数据源卡片
│   ├── AddSourceDialog.vue     # 导入数据源弹窗
│   ├── FieldTable.vue          # 字段表格
│   ├── TemplateConfigDialog.vue # 代码模板配置
│   └── ChangelogDialog.vue     # 变更检测弹窗
├── views/
│   ├── HomeView.vue            # 首页（数据源列表）
│   └── DetailView.vue          # 接口详情页
├── store/
│   ├── useSwaggerStore.js      # 数据源状态管理
│   ├── useTemplateStore.js     # 代码模板管理
│   └── useFavoriteStore.js     # 收藏管理
├── utils/
│   ├── swaggerParser.js        # Swagger/OpenAPI 解析器
│   ├── templateRenderer.js     # 代码模板渲染
│   ├── mockGenerator.js        # Mock 数据生成
│   └── diffUtil.js             # 接口变更对比
├── style.css                   # 全局样式与主题变量
└── main.js                     # 入口文件
electron/
├── main.js                     # Electron 主进程
└── preload.js                  # 预加载脚本
```

## 快速开始

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
# Web 开发
npm run dev

# Electron 开发
npm run electron:dev
```

### 打包桌面应用

```bash
npm run electron:build
```

打包产物输出到 `C:\swagger-app\win-unpacked`。

## 使用说明

1. **添加数据源** — 点击「URL 导入」输入 Swagger JSON 地址，或「JSON 导入」上传本地文件
2. **浏览接口** — 点击卡片进入详情页，左侧分组筛选，右侧查看入参/出参
3. **导出代码** — 点击接口行的「导出代码」选择模板，自动生成并复制
4. **Mock 数据** — 切换到 Mock 标签页，一键生成随机测试数据
5. **变更检测** — 点击「刷新」后自动对比，有变更时弹窗提示
6. **配置共享** — 设置菜单中「导出全部配置」，发给同事「导入配置」即可

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| `/` | 聚焦搜索框 |
| `Ctrl+F` | 页面内查找（桌面应用） |
| `Esc` | 清空搜索 / 关闭查找 |

## License

MIT
