const { contextBridge, ipcRenderer } = require('electron');

// Expõe APIs do sistema de forma segura ao frontend (Renderer Process)
contextBridge.exposeInMainWorld('printReadyAPI', {
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  detectCorelDraw: () => ipcRenderer.invoke('detect-coreldraw'),
  processImage: (data) => ipcRenderer.invoke('process-image', data),
  onLog: (callback) => ipcRenderer.on('log-message', (event, value) => callback(value))
});
