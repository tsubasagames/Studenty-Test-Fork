const { app, BrowserWindow, ipcMain, dialog, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Native Wayland support without forcing legacy X11/XWayland
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
  app.commandLine.appendSwitch('enable-features', 'WebRTCPipeWireCapturer,WaylandWindowDecorations');
  if (process.env.WAYLAND_DISPLAY && !process.env.ELECTRON_OZONE_PLATFORM_HINT) {
    process.env.ELECTRON_OZONE_PLATFORM_HINT = 'auto';
  }
}

const PORTAL_PARTITION = 'persist:studenty-portals';
const WEBSITES_PARTITION = 'persist:studenty-websites';

const DEFAULT_PORTALS = [
  {
    id: 'teams',
    name: 'Microsoft Teams',
    url: 'https://teams.cloud.microsoft',
    builtin: true,
    color: '#5b5fc7'
  },
  {
    id: 'classroom',
    name: 'Google Classroom',
    url: 'https://classroom.google.com',
    builtin: true,
    color: '#1e8e3e'
  },
  {
    id: 'canvas',
    name: 'Canvas',
    url: 'https://canvas.instructure.com',
    builtin: true,
    color: '#e63946'
  },
  {
    id: 'moodle',
    name: 'Moodle',
    url: 'https://moodle.org',
    builtin: true,
    color: '#f98012'
  }
];

const DEFAULT_WEBSITES = [
  {
    id: 'wayground',
    name: 'Wayground',
    url: 'https://wayground.com',
    category: 'Practice & Quizzes',
    builtin: true,
    color: '#8b5cf6'
  },
  {
    id: 'geogebra',
    name: 'GeoGebra',
    url: 'https://www.geogebra.org/calculator',
    category: 'Math & Graphing',
    builtin: true,
    color: '#3b82f6'
  },
  {
    id: 'desmos',
    name: 'Desmos',
    url: 'https://www.desmos.com/calculator',
    category: 'Graphing Calculator',
    builtin: true,
    color: '#16a34a'
  },
  {
    id: 'khan-academy',
    name: 'Khan Academy',
    url: 'https://www.khanacademy.org',
    category: 'Lessons & Practice',
    builtin: true,
    color: '#0ea5e9'
  },
  {
    id: 'quizlet',
    name: 'Quizlet',
    url: 'https://quizlet.com',
    category: 'Flashcards & Study',
    builtin: true,
    color: '#4f46e5'
  },
  {
    id: 'wolframalpha',
    name: 'WolframAlpha',
    url: 'https://www.wolframalpha.com',
    category: 'Computational Solver',
    builtin: true,
    color: '#ea580c'
  }
];

const DEFAULT_NOTES = {
  subjects: [
    { id: 'general', name: 'General', color: '#3b82f6' },
    { id: 'math', name: 'Mathematics', color: '#8b5cf6' },
    { id: 'science', name: 'Science', color: '#10b981' }
  ],
  notes: [
    {
      id: 'welcome-note',
      subjectId: 'general',
      title: 'Welcome to Studenty',
      content: 'Your notes, subjects, attached images, study cards, study websites, and student portals are saved locally on your PC and persist across restarts.',
      images: [],
      updatedAt: Date.now()
    }
  ]
};

const DEFAULT_FLASHCARDS = {
  decks: [
    {
      id: 'starter-deck',
      subjectId: 'general',
      title: 'Study Tips',
      cards: [
        {
          id: 'card-1',
          front: 'What is active recall?',
          back: 'Testing yourself on material rather than passively re-reading it.',
          mastered: false
        },
        {
          id: 'card-2',
          front: 'What is spaced repetition?',
          back: 'Reviewing information at increasing intervals over time to improve long-term retention.',
          mastered: false
        }
      ]
    }
  ]
};

const DEFAULT_SETTINGS = {
  activePortalId: 'classroom',
  portalPanelOpen: false,
  portalPanelWidth: 520,
  theme: 'dark'
};

function getDataDir() {
  const dir = path.join(app.getPath('userData'), 'studenty-data');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getImagesDir() {
  const dir = path.join(getDataDir(), 'images');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function readJsonFile(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) {
      writeJsonFile(filePath, fallback);
      return JSON.parse(JSON.stringify(fallback));
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error(`Failed to read ${filePath}:`, err);
    return JSON.parse(JSON.stringify(fallback));
  }
}

function writeJsonFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function sanitizeUrl(input) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function configureSessionPermissions(partitionName) {
  const targetSession = session.fromPartition(partitionName);
  const allowedPermissions = new Set([
    'media',
    'mediaKeySystem',
    'display-capture',
    'notifications',
    'fullscreen',
    'clipboard-read',
    'clipboard-sanitized-write',
    'pointerLock'
  ]);

  targetSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.has(permission));
  });

  targetSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.has(permission);
  });
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    title: 'Studenty',
    backgroundColor: '#111318',
    icon: path.join(__dirname, 'build', 'icon.svg'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      spellcheck: true
    }
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('studenty:window-state', { maximized: true });
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('studenty:window-state', { maximized: false });
  });
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() === 'webview') {
    contents.setWindowOpenHandler(({ url }) => {
      if (/^(https:\/\/(login\.|accounts\.|auth\.|teams\.|.*cloud\.microsoft|classroom\.|canvas\.|moodle\.))/i.test(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 540,
            height: 700,
            webPreferences: {
              partition: PORTAL_PARTITION,
              contextIsolation: true,
              nodeIntegration: false
            }
          }
        };
      }
      if (/^https?:\/\//i.test(url)) {
        contents.loadURL(url);
      }
      return { action: 'deny' };
    });
  }
});

app.whenReady().then(() => {
  getDataDir();
  getImagesDir();
  configureSessionPermissions(PORTAL_PARTITION);
  configureSessionPermissions(WEBSITES_PARTITION);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// --- Window Controls ---
ipcMain.handle('studenty:window-minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('studenty:window-maximize', () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
    return false;
  }
  mainWindow.maximize();
  return true;
});

ipcMain.handle('studenty:window-close', () => {
  mainWindow?.close();
});

ipcMain.handle('studenty:app-quit', () => {
  app.quit();
});

// --- Persistent Local Storage ---
ipcMain.handle('studenty:load-all', () => {
  const dataDir = getDataDir();
  const notesData = readJsonFile(path.join(dataDir, 'notes.json'), DEFAULT_NOTES);
  const flashcardsData = readJsonFile(path.join(dataDir, 'flashcards.json'), DEFAULT_FLASHCARDS);
  let portalsData = readJsonFile(path.join(dataDir, 'portals.json'), DEFAULT_PORTALS);
  const websitesData = readJsonFile(path.join(dataDir, 'websites.json'), DEFAULT_WEBSITES);
  const settingsData = readJsonFile(path.join(dataDir, 'settings.json'), DEFAULT_SETTINGS);

  if (Array.isArray(portalsData)) {
    let migrated = false;
    portalsData = portalsData.map((p) => {
      if (p.id === 'teams' && p.url === 'https://teams.microsoft.com') {
        migrated = true;
        return { ...p, url: 'https://teams.cloud.microsoft' };
      }
      return p;
    });
    if (migrated) {
      writeJsonFile(path.join(dataDir, 'portals.json'), portalsData);
    }
  }

  return {
    notesData,
    flashcardsData,
    portals: Array.isArray(portalsData) && portalsData.length > 0 ? portalsData : DEFAULT_PORTALS,
    websites: Array.isArray(websitesData) && websitesData.length > 0 ? websitesData : DEFAULT_WEBSITES,
    settings: { ...DEFAULT_SETTINGS, ...settingsData },
    imagesDir: getImagesDir(),
    platformInfo: {
      platform: process.platform,
      wayland: Boolean(process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === 'wayland')
    }
  };
});

ipcMain.handle('studenty:save-notes', (_event, notesData) => {
  writeJsonFile(path.join(getDataDir(), 'notes.json'), notesData);
  return true;
});

ipcMain.handle('studenty:save-flashcards', (_event, flashcardsData) => {
  writeJsonFile(path.join(getDataDir(), 'flashcards.json'), flashcardsData);
  return true;
});

ipcMain.handle('studenty:save-portals', (_event, portals) => {
  const cleaned = (Array.isArray(portals) ? portals : DEFAULT_PORTALS).map((p) => ({
    ...p,
    url: sanitizeUrl(p.url)
  }));
  writeJsonFile(path.join(getDataDir(), 'portals.json'), cleaned);
  return cleaned;
});

ipcMain.handle('studenty:save-websites', (_event, websites) => {
  const cleaned = (Array.isArray(websites) ? websites : DEFAULT_WEBSITES).map((w) => ({
    ...w,
    url: sanitizeUrl(w.url)
  }));
  writeJsonFile(path.join(getDataDir(), 'websites.json'), cleaned);
  return cleaned;
});

ipcMain.handle('studenty:save-settings', (_event, settings) => {
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  writeJsonFile(path.join(getDataDir(), 'settings.json'), merged);
  return merged;
});

ipcMain.handle('studenty:attach-image', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Attach Image to Note',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }]
  });

  if (result.canceled || !result.filePaths.length) {
    return [];
  }

  const imagesDir = getImagesDir();
  const saved = [];

  for (const srcPath of result.filePaths) {
    const ext = path.extname(srcPath).toLowerCase() || '.png';
    const fileName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
    const destPath = path.join(imagesDir, fileName);
    fs.copyFileSync(srcPath, destPath);
    saved.push({
      id: crypto.randomUUID(),
      fileName,
      originalName: path.basename(srcPath),
      fileUrl: `file://${destPath}`
    });
  }

  return saved;
});

ipcMain.handle('studenty:save-clipboard-image', (_event, { base64Data, ext = '.png', originalName = 'pasted-image.png' }) => {
  if (!base64Data) return null;
  const imagesDir = getImagesDir();
  const safeExt = ext.startsWith('.') ? ext : `.${ext}`;
  const fileName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`;
  const destPath = path.join(imagesDir, fileName);
  const buffer = Buffer.from(base64Data, 'base64');
  fs.writeFileSync(destPath, buffer);
  return {
    id: crypto.randomUUID(),
    fileName,
    originalName,
    fileUrl: `file://${destPath}`
  };
});

ipcMain.handle('studenty:delete-image', (_event, fileName) => {
  if (!fileName) return false;
  const target = path.join(getImagesDir(), path.basename(fileName));
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
  }
  return true;
});

ipcMain.handle('studenty:open-external', (_event, url) => {
  const safe = sanitizeUrl(url);
  if (safe) {
    shell.openExternal(safe);
  }
});
