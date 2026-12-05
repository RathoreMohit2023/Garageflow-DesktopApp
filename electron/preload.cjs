const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('garageflow', {
  isDesktop: true,
  appInfo: () => ipcRenderer.invoke('app:info'),
  printHtml: (html) => ipcRenderer.invoke('doc:print', html),
  savePdf: (html, fileName) =>
    ipcRenderer.invoke('doc:savePdf', { html, fileName }),
  openPdf: (html, fileName) =>
    ipcRenderer.invoke('doc:openPdf', { html, fileName }),
  showInFolder: (filePath) => ipcRenderer.invoke('doc:showInFolder', filePath),
  secure: {
    isAvailable: () => ipcRenderer.invoke('secure:available'),
    get: (key) => ipcRenderer.invoke('secure:get', key),
    set: (key, value) => ipcRenderer.invoke('secure:set', key, value),
    remove: (key) => ipcRenderer.invoke('secure:remove', key),
  },
});
