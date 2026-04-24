const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isElectron: true,
  findInPage: (text, options) => ipcRenderer.send('find-in-page', text, options),
  stopFind: () => ipcRenderer.send('stop-find'),
  onOpenFindBar: (cb) => ipcRenderer.on('open-find-bar', cb),
  onFindResult: (cb) => ipcRenderer.on('find-result', (event, result) => cb(result)),
})
