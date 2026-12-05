const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  safeStorage,
  shell,
} = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const APP_NAME = 'GarageFlow';
app.setName(APP_NAME);

const DEV_URL = process.env.ELECTRON_DEV_URL;
const isDev = !!DEV_URL;

let mainWindow = null;

/* ----------------------------- window state ----------------------------- */
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

const readWindowState = () => {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
  } catch {
    return {};
  }
};

const saveWindowState = () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const bounds = mainWindow.getNormalBounds();
    fs.writeFileSync(
      stateFile(),
      JSON.stringify({ ...bounds, maximized: mainWindow.isMaximized() })
    );
  } catch {
    // window state is best effort
  }
};

/* ------------------------------ main window ----------------------------- */
function createWindow() {
  const state = readWindowState();

  mainWindow = new BrowserWindow({
    width: state.width || 1280,
    height: state.height || 800,
    x: state.x,
    y: state.y,
    minWidth: 1024,
    minHeight: 680,
    title: APP_NAME,
    backgroundColor: '#0F172A',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  if (state.maximized) mainWindow.maximize();
  mainWindow.once('ready-to-show', () => mainWindow.show());

  // Keep window title as "GarageFlow" everywhere.
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
    mainWindow.setTitle(APP_NAME);
  });

  mainWindow.on('close', saveWindowState);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Open external links in the default browser, never inside the app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) || /^(tel|mailto):/i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow.webContents.getURL();
    if (url !== current && !url.startsWith(DEV_URL || 'file://')) {
      event.preventDefault();
    }
  });

  if (isDev) {
    mainWindow.loadURL(DEV_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function buildMenu() {
  const template = [
    {
      label: APP_NAME,
      submenu: [
        { role: 'about', label: `About ${APP_NAME}` },
        { type: 'separator' },
        { role: 'quit', label: `Quit ${APP_NAME}` },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        ...(isDev ? [{ type: 'separator' }, { role: 'toggleDevTools' }] : []),
      ],
    },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* --------------------------- single instance lock ------------------------ */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    app.setAboutPanelOptions({
      applicationName: APP_NAME,
      applicationVersion: app.getVersion(),
    });
    buildMenu();
    createWindow();
    setupAutoUpdate();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

/* ------------------------------ auto update ------------------------------ */
function setupAutoUpdate() {
  if (isDev || !app.isPackaged) return;
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  } catch {
    // updates are optional (needs a publish provider in electron-builder.yml)
  }
}

/* ----------------------------- documents / PDF --------------------------- */
const safeFileName = (name = 'GarageFlow_Document') =>
  String(name).replace(/[^\w-]+/g, '_').slice(0, 80) || 'GarageFlow_Document';

async function htmlToWindow(html) {
  const win = new BrowserWindow({
    show: false,
    width: 800,
    height: 1100,
    webPreferences: {
      // Helper window only renders static HTML for print/PDF — keep it simple.
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      javascript: false,
    },
  });
  const tmp = path.join(
    os.tmpdir(),
    `garageflow-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.html`
  );
  fs.writeFileSync(tmp, String(html || ''), 'utf8');

  await new Promise((resolve, reject) => {
    const onFail = (_e, code, desc) => {
      cleanup();
      reject(new Error(desc || `Failed to load document (${code})`));
    };
    const onOk = () => {
      cleanup();
      // brief settle so layout/images are ready for printToPDF
      setTimeout(resolve, 150);
    };
    const cleanup = () => {
      win.webContents.removeListener('did-fail-load', onFail);
      win.webContents.removeListener('did-finish-load', onOk);
    };
    win.webContents.once('did-fail-load', onFail);
    win.webContents.once('did-finish-load', onOk);
    win.loadFile(tmp).catch((err) => {
      cleanup();
      reject(err);
    });
  });

  return { win, tmp };
}

async function renderPdfBuffer(html) {
  const { win, tmp } = await htmlToWindow(html);
  try {
    return await win.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      margins: { marginType: 'default' },
    });
  } finally {
    if (!win.isDestroyed()) win.destroy();
    fs.unlink(tmp, () => {});
  }
}

async function writeAndOpenPdf(html, fileName) {
  const buffer = await renderPdfBuffer(html);
  const target = path.join(
    os.tmpdir(),
    `${safeFileName(fileName)}-${Date.now()}.pdf`
  );
  fs.writeFileSync(target, buffer);
  const error = await shell.openPath(target);
  if (error) throw new Error(error || 'Unable to open PDF viewer');
  return { ok: true, path: target };
}

ipcMain.handle('doc:print', async (_event, html) => {
  // Prefer system print dialog; if it fails (common on Linux with no printers),
  // fall back to generating and opening a PDF.
  try {
    const { win, tmp } = await htmlToWindow(html);
    const printed = await new Promise((resolve) => {
      win.webContents.print({ printBackground: true }, (success, reason) => {
        if (!win.isDestroyed()) win.destroy();
        fs.unlink(tmp, () => {});
        resolve({ success: !!success, reason: reason || '' });
      });
    });
    if (printed.success || printed.reason === 'cancelled') {
      return { ok: true, method: 'print' };
    }
  } catch (error) {
    console.error('doc:print dialog failed, falling back to PDF:', error);
  }
  return writeAndOpenPdf(html, 'GarageFlow_Print');
});

ipcMain.handle('doc:savePdf', async (_event, { html, fileName }) => {
  try {
    const buffer = await renderPdfBuffer(html);
    const result = await dialog.showSaveDialog(mainWindow || undefined, {
      title: 'Save PDF',
      defaultPath: path.join(
        app.getPath('documents'),
        `${safeFileName(fileName)}.pdf`
      ),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(result.filePath, buffer);
    return { ok: true, path: result.filePath };
  } catch (error) {
    console.error('doc:savePdf failed:', error);
    return { ok: false, error: error?.message || 'Unable to save PDF' };
  }
});

ipcMain.handle('doc:openPdf', async (_event, { html, fileName }) => {
  try {
    return await writeAndOpenPdf(html, fileName || 'GarageFlow_Document');
  } catch (error) {
    console.error('doc:openPdf failed:', error);
    return { ok: false, error: error?.message || 'Unable to open PDF' };
  }
});

ipcMain.handle('doc:showInFolder', (_event, filePath) => {
  if (filePath) shell.showItemInFolder(filePath);
});

/* ------------------------------ secure storage --------------------------- */
// Used for "Remember me" credentials. Encrypted with the OS keychain
// (Windows DPAPI / macOS Keychain / Linux libsecret) via Electron safeStorage.
const secureFile = () => path.join(app.getPath('userData'), 'secure-store.json');

const readSecure = () => {
  try {
    return JSON.parse(fs.readFileSync(secureFile(), 'utf8'));
  } catch {
    return {};
  }
};

const writeSecure = (data) => {
  fs.writeFileSync(secureFile(), JSON.stringify(data));
};

ipcMain.handle('secure:available', () => safeStorage.isEncryptionAvailable());

ipcMain.handle('secure:get', (_event, key) => {
  const store = readSecure();
  const raw = store[key];
  if (!raw) return null;
  try {
    if (raw.enc && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(raw.value, 'base64'));
    }
    return null;
  } catch {
    return null;
  }
});

ipcMain.handle('secure:set', (_event, key, value) => {
  if (!safeStorage.isEncryptionAvailable()) return false;
  const store = readSecure();
  store[key] = {
    enc: true,
    value: safeStorage.encryptString(String(value)).toString('base64'),
  };
  writeSecure(store);
  return true;
});

ipcMain.handle('secure:remove', (_event, key) => {
  const store = readSecure();
  delete store[key];
  writeSecure(store);
  return true;
});

ipcMain.handle('app:info', () => ({
  name: APP_NAME,
  version: app.getVersion(),
  platform: process.platform,
}));
