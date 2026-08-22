const { app, BrowserWindow, shell, session, Menu, ipcMain } = require('electron')
const path = require('path')

const isDev = process.env.NODE_ENV === 'development'

let mainWindow
let findWindow = null
let lastFindText = ''

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Swagger 接口管理工具',
    // 打包后 exe 自带图标，这里主要是让开发模式和窗口/任务栏图标一致。
    // 放在 electron/ 下是因为该目录会被打进包里（见 package.json 的 build.files）
    icon: path.join(__dirname, 'icon.png'),
    frame: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    backgroundColor: '#f5f7fa',
    show: false,
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url)
      return { action: 'deny' }
    }
    return { action: 'allow' }
  })

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('页面加载失败:', errorCode, errorDescription)
  })

  // Ctrl+F 打开查找窗口
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.key.toLowerCase() === 'f' && input.type === 'keyDown') {
      event.preventDefault()
      openFindWindow()
    }
  })

  // 主窗口关闭时关闭查找窗口
  mainWindow.on('closed', () => {
    if (findWindow && !findWindow.isDestroyed()) findWindow.close()
    mainWindow = null
  })

  // 主窗口移动/缩放时重新定位查找窗口
  mainWindow.on('move', repositionFindWindow)
  mainWindow.on('resize', repositionFindWindow)

  // findInPage 结果回调
  mainWindow.webContents.on('found-in-page', (event, result) => {
    if (findWindow && !findWindow.isDestroyed()) {
      findWindow.webContents.send('find-result', {
        current: result.activeMatchOrdinal,
        total: result.matches,
      })
    }
  })
}

function repositionFindWindow() {
  if (!findWindow || findWindow.isDestroyed() || !mainWindow) return
  const bounds = mainWindow.getBounds()
  const fw = 360
  const fh = 48
  findWindow.setBounds({
    x: bounds.x + bounds.width - fw - 20,
    y: bounds.y + 60,
    width: fw,
    height: fh,
  })
}

function openFindWindow() {
  if (findWindow && !findWindow.isDestroyed()) {
    findWindow.focus()
    findWindow.webContents.send('focus-input')
    return
  }

  const bounds = mainWindow.getBounds()
  const fw = 360
  const fh = 48

  findWindow = new BrowserWindow({
    width: fw,
    height: fh,
    x: bounds.x + bounds.width - fw - 20,
    y: bounds.y + 60,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    parent: mainWindow,
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: true,
    },
  })

  // 检测当前主题
  const isDark = mainWindow.webContents.executeJavaScript(
    'document.documentElement.classList.contains("dark")'
  ).catch(() => false)

  isDark.then((dark) => {
    const bg = dark ? '#1D1E1F' : '#FFFFFF'
    const border = dark ? '#3A3B3D' : '#DCDFE6'
    const inputBg = dark ? '#262727' : '#F4F5F7'
    const text = dark ? '#E5EAF3' : '#09090B'
    const textSub = dark ? '#A3A6AD' : '#71717A'
    const primary = dark ? '#409EFF' : '#3B82F6'

    findWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
<!DOCTYPE html>
<html>
<head>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body {
  font-family: 'Segoe UI', 'Microsoft YaHei', sans-serif;
  background: ${bg};
  border: 1px solid ${border};
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 10px;
  height: 48px;
  -webkit-app-region: no-drag;
  overflow: hidden;
}
input {
  flex: 1;
  height: 30px;
  border: 1px solid ${border};
  border-radius: 4px;
  padding: 0 8px;
  font-size: 13px;
  outline: none;
  background: ${inputBg};
  color: ${text};
  min-width: 0;
}
input:focus { border-color: ${primary}; }
.info { font-size: 12px; color: ${textSub}; min-width: 38px; text-align: center; font-variant-numeric: tabular-nums; }
button {
  display:flex; align-items:center; justify-content:center;
  width: 28px; height: 28px; border: none; border-radius: 4px;
  background: transparent; color: ${textSub}; cursor: pointer;
  font-size: 16px;
}
button:hover { background: ${inputBg}; color: ${text}; }
</style>
</head>
<body>
  <input id="inp" placeholder="查找..." spellcheck="false" autofocus />
  <span class="info" id="info"></span>
  <button id="prev" title="上一个">&#8593;</button>
  <button id="next" title="下一个">&#8595;</button>
  <button id="close" title="关闭">&times;</button>
<script>
  const { ipcRenderer } = require('electron')
  const inp = document.getElementById('inp')
  const info = document.getElementById('info')
  let debounceTimer = null

  function doFind(text, forward, findNext) {
    ipcRenderer.send('find-text', text, forward, findNext)
  }

  inp.addEventListener('input', () => {
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      const text = inp.value
      if (!text) {
        ipcRenderer.send('stop-find')
        info.textContent = ''
        return
      }
      doFind(text, true, false)
    }, 50)
  })

  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (!inp.value) return
      doFind(inp.value, !e.shiftKey, true)
    }
    if (e.key === 'Escape') {
      ipcRenderer.send('close-find')
    }
  })

  document.getElementById('prev').addEventListener('click', () => {
    if (inp.value) doFind(inp.value, false, true)
    inp.focus()
  })

  document.getElementById('next').addEventListener('click', () => {
    if (inp.value) doFind(inp.value, true, true)
    inp.focus()
  })

  document.getElementById('close').addEventListener('click', () => {
    ipcRenderer.send('close-find')
  })

  ipcRenderer.on('find-result', (e, result) => {
    info.textContent = result.total > 0 ? result.current + '/' + result.total : '0/0'
  })

  ipcRenderer.on('focus-input', () => {
    inp.focus()
    inp.select()
  })

  inp.focus()
</script>
</body>
</html>
    `)}`)
  })

  findWindow.on('closed', () => {
    mainWindow.webContents.stopFindInPage('clearSelection')
    findWindow = null
    lastFindText = ''
  })

  // 失焦时不自动关闭，保持打开
  findWindow.on('blur', () => {
    // 不做任何事，让用户可以在主窗口和查找窗口间切换
  })
}

// IPC: 查找文本
ipcMain.on('find-text', (event, text, forward, findNext) => {
  if (!mainWindow || !text) return
  lastFindText = text
  mainWindow.webContents.findInPage(text, { forward, findNext })
})

ipcMain.on('stop-find', () => {
  if (!mainWindow) return
  mainWindow.webContents.stopFindInPage('clearSelection')
})

ipcMain.on('close-find', () => {
  if (findWindow && !findWindow.isDestroyed()) {
    findWindow.close()
  }
})

// CORS
function disableCors() {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Access-Control-Allow-Origin': ['*'],
        'Access-Control-Allow-Methods': ['GET, POST, PUT, DELETE, OPTIONS'],
        'Access-Control-Allow-Headers': ['*'],
      },
    })
  })
}

app.whenReady().then(() => {
  disableCors()
  createWindow()

  const template = [
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '刷新' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { role: 'resetZoom', label: '重置缩放' },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
