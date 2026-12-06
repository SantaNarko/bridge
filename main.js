// Bridge — nuotolinis kompiuterio valdymas (main process)
const { app, BrowserWindow, ipcMain, desktopCapturer, screen, Tray, Menu, nativeImage, session } = require('electron');
const path = require('path');
const input = require('./input');

if (process.env.BRIDGE_USER_DATA) app.setPath('userData', process.env.BRIDGE_USER_DATA);

let win = null;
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

ipcMain.on('flash', () => {
  if (win && !win.isFocused()) win.flashFrame(true);
});
