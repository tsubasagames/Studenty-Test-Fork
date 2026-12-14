const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('studentyAPI', {
  loadAll: () => ipcRenderer.invoke('studenty:load-all'),
  saveNotes: (data) => ipcRenderer.invoke('studenty:save-notes', data),
  saveFlashcards: (data) => ipcRenderer.invoke('studenty:save-flashcards', data),
  savePortals: (portals) => ipcRenderer.invoke('studenty:save-portals', portals),
  saveWebsites: (websites) => ipcRenderer.invoke('studenty:save-websites', websites),
  saveSettings: (settings) => ipcRenderer.invoke('studenty:save-settings', settings),
  attachImage: () => ipcRenderer.invoke('studenty:attach-image'),
  saveClipboardImage: (payload) => ipcRenderer.invoke('studenty:save-clipboard-image', payload),
  deleteImage: (fileName) => ipcRenderer.invoke('studenty:delete-image', fileName),
  openExternal: (url) => ipcRenderer.invoke('studenty:open-external', url),
  windowMinimize: () => ipcRenderer.invoke('studenty:window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('studenty:window-maximize'),
  windowClose: () => ipcRenderer.invoke('studenty:window-close'),
  appQuit: () => ipcRenderer.invoke('studenty:app-quit'),
  onWindowState: (cb) => ipcRenderer.on('studenty:window-state', (_e, state) => cb(state))
});
