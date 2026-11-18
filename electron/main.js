const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const { spawn } = require('child_process');
const net = require('net');

// Keep references to child processes
let mongoProcess = null;
let backendProcess = null;
let frontendProcess = null;
let mainWindow = null;

// ─── Helpers ────────────────────────────────────────────────────────────────

function getResourcePath(relativePath) {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, relativePath);
  }
  return path.join(__dirname, '..', relativePath);
}

function waitForPort(port, timeout = 60000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tryConnect = () => {
      const client = new net.Socket();
      client.setTimeout(1000);
      client.on('connect', () => { client.destroy(); resolve(); });
      client.on('error', () => {
        client.destroy();
        if (Date.now() - start > timeout) {
          reject(new Error(`Port ${port} did not open within ${timeout}ms`));
        } else {
          setTimeout(tryConnect, 1000);
        }
      });
      client.on('timeout', () => {
        client.destroy();
        setTimeout(tryConnect, 1000);
      });
      client.connect(port, '127.0.0.1');
    };
    tryConnect();
  });
}

function log(msg) {
  console.log(`[Mahalaxmi] ${msg}`);
}

// ─── MongoDB ────────────────────────────────────────────────────────────────

async function startMongoDB() {
  const mongodbPath = getResourcePath('mongodb/bin/mongod.exe');
  const dataPath = app.isPackaged
    ? path.join(app.getPath('userData'), 'mongodb_data')
    : path.join(__dirname, '..', 'backend', 'scratch', 'mongodb_data');

  // Ensure data directory exists
  const fs = require('fs');
  fs.mkdirSync(dataPath, { recursive: true });

  log(`Starting MongoDB at ${mongodbPath}`);
  log(`Data path: ${dataPath}`);

  mongoProcess = spawn(mongodbPath, [
    '--port', '27018',
    '--dbpath', dataPath,
    '--replSet', 'rs0',
    '--setParameter', 'diagnosticDataCollectionEnabled=false',
    '--bind_ip', '127.0.0.1'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  mongoProcess.stdout.on('data', d => log(`[MongoDB] ${d.toString().trim()}`));
  mongoProcess.stderr.on('data', d => log(`[MongoDB ERR] ${d.toString().trim()}`));
  mongoProcess.on('error', err => log(`MongoDB error: ${err.message}`));

  // Wait for MongoDB port
  log('Waiting for MongoDB on port 27018...');
  await waitForPort(27018, 30000);
  log('MongoDB is ready!');

  // Initialize replica set if needed
  try {
    const { execSync } = require('child_process');
    const mongoShellPath = getResourcePath('mongodb/bin/mongosh.exe');
    if (require('fs').existsSync(mongoShellPath)) {
      execSync(`"${mongoShellPath}" --port 27018 --eval "try { rs.status() } catch(e) { rs.initiate({_id:'rs0', members:[{_id:0, host:'127.0.0.1:27018'}]}) }" --quiet`, { timeout: 10000 });
    }
  } catch (e) {
    log('ReplicaSet init (may already be initialized): ' + e.message);
  }
}

// ─── NestJS Backend ─────────────────────────────────────────────────────────

async function startBackend() {
  const backendDist = getResourcePath('backend/dist');
  const backendMain = path.join(backendDist, 'src', 'main.js');
  const backendNodeModules = getResourcePath('backend/node_modules');
  const prismaSchema = getResourcePath('backend/prisma');

  log(`Starting NestJS backend: ${backendMain}`);

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    DATABASE_URL: 'mongodb://127.0.0.1:27018/mahalaxmi?replicaSet=rs0&directConnection=true',
    JWT_SECRET: 'mahalaxmi-secret-key-2024',
    PORT: '3001',
    WHATSAPP_ENABLED: 'false',
    NODE_PATH: backendNodeModules,
    PRISMA_SCHEMA_DIR: prismaSchema,
  };

  backendProcess = spawn('node', [backendMain], {
    cwd: getResourcePath('backend'),
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  backendProcess.stdout.on('data', d => log(`[Backend] ${d.toString().trim()}`));
  backendProcess.stderr.on('data', d => log(`[Backend ERR] ${d.toString().trim()}`));
  backendProcess.on('error', err => log(`Backend error: ${err.message}`));

  log('Waiting for backend on port 3001...');
  await waitForPort(3001, 60000);
  log('Backend is ready!');
}

// ─── Next.js Frontend ────────────────────────────────────────────────────────

async function startFrontend() {
  const frontendStandalone = getResourcePath('frontend/standalone');
  const frontendServer = path.join(frontendStandalone, 'server.js');

  log(`Starting Next.js frontend: ${frontendServer}`);

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: '3000',
    HOSTNAME: '127.0.0.1',
    NEXT_PUBLIC_API_URL: 'http://localhost:3001',
  };

  frontendProcess = spawn('node', [frontendServer], {
    cwd: frontendStandalone,
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  frontendProcess.stdout.on('data', d => log(`[Frontend] ${d.toString().trim()}`));
  frontendProcess.stderr.on('data', d => log(`[Frontend ERR] ${d.toString().trim()}`));
  frontendProcess.on('error', err => log(`Frontend error: ${err.message}`));

  log('Waiting for frontend on port 3000...');
  await waitForPort(3000, 60000);
  log('Frontend is ready!');
}

// ─── Main Window ─────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Mahalaxmi Billing System',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    show: false,
    backgroundColor: '#f8fafc',
  });

  mainWindow.loadURL('http://localhost:3000');

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Remove menu bar for clean look
  mainWindow.setMenuBarVisibility(false);
}

// ─── Cleanup ──────────────────────────────────────────────────────────────────

function killAll() {
  log('Shutting down services...');
  if (frontendProcess) { try { frontendProcess.kill('SIGTERM'); } catch (e) {} }
  if (backendProcess)  { try { backendProcess.kill('SIGTERM'); }  catch (e) {} }
  if (mongoProcess)    { try { mongoProcess.kill('SIGTERM'); }    catch (e) {} }
  // Force kill after 3s
  setTimeout(() => {
    if (frontendProcess) { try { frontendProcess.kill('SIGKILL'); } catch (e) {} }
    if (backendProcess)  { try { backendProcess.kill('SIGKILL'); }  catch (e) {} }
    if (mongoProcess)    { try { mongoProcess.kill('SIGKILL'); }    catch (e) {} }
  }, 3000);
}

// ─── Auto Updater ─────────────────────────────────────────────────────────────

function setupAutoUpdater() {
  autoUpdater.autoDownload = false;

  autoUpdater.on('checking-for-update', () => {
    log('Checking for updates...');
  });

  autoUpdater.on('update-available', (info) => {
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Update Available',
      message: `A new version (${info.version}) of Mahalaxmi Billing is available!\n\nWould you like to download and install it?`,
      buttons: ['Download Now', 'Later'],
      defaultId: 0,
    }).then(result => {
      if (result.response === 0) {
        autoUpdater.downloadUpdate();
      }
    });
  });

  autoUpdater.on('update-not-available', () => {
    log('Application is up to date.');
  });

  autoUpdater.on('download-progress', (progress) => {
    log(`Download speed: ${Math.round(progress.bytesPerSecond / 1024)} KB/s - ${Math.round(progress.percent)}% (${Math.round(progress.transferred / 1024 / 1024)}MB/${Math.round(progress.total / 1024 / 1024)}MB)`);
    if (mainWindow) {
      mainWindow.setProgressBar(progress.percent / 100);
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    if (mainWindow) mainWindow.setProgressBar(-1);
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Update Ready',
      message: `Version ${info.version} has been downloaded.\n\nThe application will restart to install the update.`,
      buttons: ['Restart Now', 'Later'],
      defaultId: 0,
    }).then(result => {
      if (result.response === 0) {
        autoUpdater.quitAndInstall();
      }
    });
  });

  autoUpdater.on('error', (err) => {
    log(`Auto-update error: ${err.message}`);
  });

  // Check for updates 10 seconds after app starts (don't block startup)
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(err => log(`Update check failed: ${err.message}`));
  }, 10000);
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────

app.on('ready', async () => {
  // Show loading splash
  const splashWin = new BrowserWindow({
    width: 400,
    height: 300,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  splashWin.loadFile(path.join(__dirname, 'splash.html'));

  try {
    await startMongoDB();
    await startBackend();
    await startFrontend();

    createWindow();
    splashWin.destroy();
    setupAutoUpdater();
  } catch (err) {
    log(`Startup failed: ${err.message}`);
    dialog.showErrorBox('Startup Error', `Failed to start Mahalaxmi Billing:\n\n${err.message}\n\nPlease contact support.`);
    app.quit();
  }
});

app.on('window-all-closed', () => {
  killAll();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', killAll);

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

process.on('SIGINT', () => { killAll(); app.quit(); });
process.on('SIGTERM', () => { killAll(); app.quit(); });
