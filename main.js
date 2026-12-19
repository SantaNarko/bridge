// Bridge — nuotolinis kompiuterio valdymas (main process)
const { app, BrowserWindow, ipcMain, desktopCapturer, screen, Tray, Menu, nativeImage, session } = require('electron');
const path = require('path');
const input = require('./input');

if (process.env.BRIDGE_USER_DATA) app.setPath('userData', process.env.BRIDGE_USER_DATA);

let win = null;

// updates from GitHub Releases (link at the bottom of the window, and once a day by itself)
require('./updater')({ repo: 'Vakajank-cy/bridge', name: 'Bridge', window: () => win, lang: () => process.env.BRIDGE_LANG || app.getLocale() });
let tray = null;
let quitting = false;

// Allow only one running copy of the app (except in tests)
if (!process.env.BRIDGE_ALLOW_MULTI && !app.requestSingleInstanceLock()) {
  app.quit();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 720,
    minHeight: 520,
    title: 'Bridge',
    show: !process.argv.includes('--hidden'),
    backgroundColor: '#0d1117',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false, // keep streaming when the window is minimised
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), {
    query: { role: process.env.BRIDGE_ROLE || '' },
  });

  // Closing the window keeps the app in the tray so other computers can still connect
  win.on('close', (e) => {
    if (!quitting && tray && process.env.BRIDGE_KEEP_IN_TRAY !== '0') {
      e.preventDefault();
      win.hide();
    }
  });
}

function createTray() {
  try {
    const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
    if (img.isEmpty()) return;
    tray = new Tray(img);
    tray.setToolTip('Bridge');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Atidaryti Bridge', click: () => { win.show(); win.focus(); } },
      { type: 'separator' },
      { label: app.getLocale().startsWith('lt') ? 'Išeiti' : 'Quit', click: () => { quitting = true; app.quit(); } },
    ]));
    tray.on('click', () => { win.show(); win.focus(); });
  } catch (_) { /* the tray is optional */ }
}

app.on('second-instance', () => {
  if (win) { win.show(); win.focus(); }
});

app.whenReady().then(() => {
  // Screen capture in the renderer (getDisplayMedia): always the main display
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, callback) => {
    const sources = await desktopCapturer.getSources({ types: ['screen'] });
    callback({ video: sources[0] });
  });
  createWindow();
  createTray();
});

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (win) win.show(); });

/* ---------------- IPC ---------------- */

ipcMain.handle('screen-source', async () => {
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
  const primary = screen.getPrimaryDisplay();
  const match = sources.find(s => String(s.display_id) === String(primary.id)) || sources[0];
  return match ? { id: match.id, name: match.name } : null;
});

ipcMain.handle('screen-info', async () => {
  const d = screen.getPrimaryDisplay();
  return {
    width: Math.round(d.size.width * d.scaleFactor),
    height: Math.round(d.size.height * d.scaleFactor),
    scale: d.scaleFactor,
    platform: process.platform,
  };
});

ipcMain.handle('input', async (_e, ev) => input.handle(ev));

ipcMain.handle('auto-start', (_e, enable) => {
  if (typeof enable === 'boolean') {
    app.setLoginItemSettings({ openAtLogin: enable, args: ['--hidden'] });
  }
  return app.getLoginItemSettings().openAtLogin;
});

ipcMain.handle('platform', () => process.platform);

// ---- 1.2: files, clipboard and saved passwords
const fs = require('fs');
const { clipboard, safeStorage, shell } = require('electron');
ipcMain.handle('clip-read', () => clipboard.readText());
ipcMain.handle('clip-write', (_e, text) => { clipboard.writeText(String(text || '').slice(0, 1_000_000)); return true; });
// files from the other computer go to Downloads/Bridge, never anywhere else
// received files go to Downloads/Bridge (some systems report the home folder when Downloads is missing)
function bridgeDownloads() {
  let d = app.getPath('downloads');
  if (path.resolve(d) === path.resolve(app.getPath('home'))) d = path.join(d, 'Downloads');
  return path.join(d, 'Bridge');
}
ipcMain.handle('file-save', (_e, name, bytes) => {
  const dir = bridgeDownloads();
  fs.mkdirSync(dir, { recursive: true });
  const base = path.basename(String(name || 'file')).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 120) || 'file';
  let target = path.join(dir, base);
  const ext = path.extname(base), stem = base.slice(0, base.length - ext.length);
  for (let i = 1; fs.existsSync(target); i++) target = path.join(dir, `${stem} (${i})${ext}`);
  fs.writeFileSync(target, Buffer.from(bytes));
  return target;
});
ipcMain.handle('file-show', (_e, p) => { if (typeof p === 'string' && p.startsWith(bridgeDownloads())) shell.showItemInFolder(p); });
ipcMain.handle('secret-seal', (_e, text) => safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(String(text)).toString('base64') : null);
ipcMain.handle('secret-open', (_e, b64) => { try { return safeStorage.decryptString(Buffer.from(String(b64), 'base64')); } catch (_) { return null; } });

ipcMain.on('flash', () => {
  if (win && !win.isFocused()) win.flashFrame(true);
});
