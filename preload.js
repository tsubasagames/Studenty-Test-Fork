const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('studentyAPI', {
  loadAll: () => ipcRenderer.invoke('studenty:load-all'),
  saveNotes: (data) => ipcRenderer.invoke('studenty:save-notes', data),
  saveFlashcards: (data) => ipcRenderer.invoke('studenty:save-flashcards', data),
  savePortals: (portals) => ipcRenderer.invoke('studenty:save-portals', portals),
  saveSettings: (settings) => ipcRenderer.invoke('studenty:save-settings', settings),
  attachImage: () => ipcRenderer.invoke('studenty:attach-image'),
  deleteImage: (fileName) => ipcRenderer.invoke('studenty:delete-image', fileName),
  openExternal: (url) => ipcRenderer.invoke('studenty:open-external', url)
});
