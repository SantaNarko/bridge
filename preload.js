const { contextBridge, ipcRenderer } = require('electron');
const os = require('os');

contextBridge.exposeInMainWorld('bridge', {
  checkUpdates: () => ipcRenderer.invoke('updater:check'),
  screenSource: () => ipcRenderer.invoke('screen-source'),
  screenInfo: () => ipcRenderer.invoke('screen-info'),
  input: (ev) => ipcRenderer.invoke('input', ev),
  autoStart: (enable) => ipcRenderer.invoke('auto-start', enable),
  platform: () => ipcRenderer.invoke('platform'),
  flash: () => ipcRenderer.send('flash'),
  clipRead: () => ipcRenderer.invoke('clip-read'),
  clipWrite: (text) => ipcRenderer.invoke('clip-write', text),
  fileSave: (name, bytes) => ipcRenderer.invoke('file-save', name, bytes),
  fileShow: (p) => ipcRenderer.invoke('file-show', p),
  seal: (text) => ipcRenderer.invoke('secret-seal', text),
  unseal: (b64) => ipcRenderer.invoke('secret-open', b64),
  hostname: os.hostname(),
  env: {
    peerHost: process.env.BRIDGE_PEER_HOST || '',
    peerPort: process.env.BRIDGE_PEER_PORT || '',
    peerSecure: process.env.BRIDGE_PEER_SECURE || '',
    testId: process.env.BRIDGE_TEST_ID || '',
    testPassword: process.env.BRIDGE_TEST_PASSWORD || '',
    lang: process.env.BRIDGE_LANG || '',
  },
});
