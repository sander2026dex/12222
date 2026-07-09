const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const corelBridge = require('./corelAutomation.cjs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1024,
    minHeight: 768,
    title: 'PrintReady Pro - Preparação de Estampas DTF',
    backgroundColor: '#0c0a09', // Dark Slate matching theme
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    },
    // Removendo frame nativo se desejasse frameless, mas mantemos visibilidade limpa
    autoHideMenuBar: true
  });

  // Em produção, carrega os arquivos estáticos compilados pela build do Vite.
  // Em desenvolvimento local, pode carregar o servidor do Vite (localhost:3000)
  const distPath = path.join(__dirname, '../dist/index.html');
  if (fs.existsSync(distPath)) {
    mainWindow.loadFile(distPath);
  } else {
    // Fallback de desenvolvimento local
    mainWindow.loadURL('http://localhost:3000');
  }

  // Ocultar menu padrão estilo comercial para deixar a interface limpa
  mainWindow.setMenuBarVisibility(false);
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// Funções utilitárias de Logging enviadas ao Renderer Process
function sendLogToFrontend(message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('log-message', message);
  }
}

// Manipuladores de chamadas IPC
ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Selecionar Pasta de Destino para Exportação DTF',
    properties: ['openDirectory', 'createDirectory']
  });
  return result.filePaths[0] || null;
});

ipcMain.handle('detect-coreldraw', async () => {
  try {
    return await corelBridge.detectCorelDRAW();
  } catch (err) {
    return { success: false, message: err.message };
  }
});

ipcMain.handle('process-image', async (event, { filePath, settings }) => {
  try {
    const result = await corelBridge.processWithCorel(filePath, settings, (msg) => {
      sendLogToFrontend(msg);
    });
    return { success: true, outputPath: result.outputPath };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
