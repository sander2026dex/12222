import { ElectronFile } from '../types';

export const electronTemplates: ElectronFile[] = [
  {
    path: 'package.json',
    language: 'json',
    description: 'Arquivo de configuração do projeto Electron local.',
    content: `{
  "name": "printready-pro-desktop",
  "version": "1.0.0",
  "description": "DTF Print Preparation & CorelDRAW COM Automation Suite",
  "main": "src/main/main.js",
  "scripts": {
    "start": "electron .",
    "build": "electron-builder"
  },
  "keywords": [
    "dtf",
    "coreldraw",
    "automation",
    "print-ready",
    "image-processing"
  ],
  "author": "PrintReady Pro",
  "license": "ISC",
  "dependencies": {
    "canvas": "^2.11.2",
    "win32ole": "^0.1.2"
  },
  "devDependencies": {
    "electron": "^28.1.0",
    "electron-builder": "^24.9.1"
  }
}`
  },
  {
    path: 'src/main/main.js',
    language: 'javascript',
    description: 'Processo principal (Main Process) do Electron.',
    content: `const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const corelBridge = require('./corelAutomation');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: '#0c0a09', // Dark Slate matching theme
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    icon: path.join(__dirname, '../../assets/icon.ico')
  });

  // Carrega a interface local ou de desenvolvimento
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  
  // Ocultar menu padrão estilo comercial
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

// Manipuladores de IPC (Comunicação de Processo)
ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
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
    const result = await corelBridge.processWithCorel(filePath, settings);
    return { success: true, ...result };
  } catch (err) {
    return { success: false, error: err.message };
  }
});`
  },
  {
    path: 'src/preload/preload.js',
    language: 'javascript',
    description: 'Script de Preload para segurança e exposição do IPC Bridge.',
    content: `const { contextBridge, ipcRenderer } = require('electron');

// Expõe APIs seguras ao painel do frontend (Renderer Process)
contextBridge.exposeInMainWorld('printReadyAPI', {
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  detectCorelDraw: () => ipcRenderer.invoke('detect-coreldraw'),
  processImage: (data) => ipcRenderer.invoke('process-image', data),
  onLog: (callback) => ipcRenderer.on('log-message', (event, value) => callback(value))
});`
  },
  {
    path: 'src/main/corelAutomation.js',
    language: 'javascript',
    description: 'Módulo Node.js de integração com CorelDRAW via COM Automation / VBA.',
    content: `/**
 * Módulo de Integração COM Automation com CorelDRAW
 * Controla o CorelDRAW instalado localmente no Windows.
 */
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

// Tenta instanciar o CorelDRAW via VBA/Powershell script temporário (Método altamente compatível e estável)
async function detectCorelDRAW() {
  return new Promise((resolve) => {
    // Lista de assinaturas COM para as versões do CorelDRAW
    const versions = [
      { id: '2025', progId: 'CorelDRAW.Application.25' },
      { id: '2024', progId: 'CorelDRAW.Application.24' },
      { id: '2021', progId: 'CorelDRAW.Application.21' },
      { id: '2019', progId: 'CorelDRAW.Application.19' }
    ];

    // Cria um script PowerShell rápido para verificar o registro do Windows para as classes COM
    const checkScript = versions.map(v => 
      \`$val = Get-ItemProperty -Path "HKLM:\\\\SOFTWARE\\\\Classes\\\\\${v.progId}" -ErrorAction SilentlyContinue; if ($val) { echo "\${v.id}" }\`
    ).join('; ');

    exec(\`powershell -Command "\${checkScript}"\`, (err, stdout) => {
      const found = stdout.trim().split('\\r\\n').filter(Boolean);
      if (found.length > 0) {
        resolve({
          success: true,
          versions: found,
          active: found[0],
          message: \`CorelDRAW Detectado: Versão \${found.join(', ')}\`
        });
      } else {
        // Tenta detectar se a pasta padrão existe se a consulta de registro falhar
        const defaultPath2024 = "C:\\\\Program Files\\\\Corel\\\\CorelDRAW Graphics Suite 2024";
        if (fs.existsSync(defaultPath2024)) {
          resolve({
            success: true,
            versions: ['2024'],
            active: '2024',
            message: 'CorelDRAW 2024 detectado via diretório de instalação.'
          });
        } else {
          resolve({
            success: false,
            versions: [],
            message: 'Nenhum CorelDRAW compatível (2019-2025) foi detectado no sistema.'
          });
        }
      }
    });
  });
}

/**
 * Processa a imagem enviando comandos ao CorelDRAW.
 * Executa comandos VBA via script PowerShell para manter compatibilidade máxima sem necessidade de compilar Node OLE C++.
 */
async function processWithCorel(filePath, settings) {
  return new Promise((resolve, reject) => {
    const outputDir = settings.defaultSavePath || path.dirname(filePath);
    const ext = settings.exportFormat.toLowerCase();
    const outputFileName = \`PrintReady_\${path.basename(filePath, path.extname(filePath))}.\${ext}\`;
    const outputPath = path.join(outputDir, outputFileName);
    const progId = settings.corelVersion === 'auto' ? 'CorelDRAW.Application' : \`CorelDRAW.Application.\${settings.corelVersion}\`;

    // Script PowerShell para automação COM nativa do CorelDRAW
    const psScript = \`
$ErrorActionPreference = "Stop"
try {
    # Conecta ao CorelDRAW ativo ou inicia um novo
    try {
        $cdr = [Runtime.InteropServices.Marshal]::GetActiveObject("\\\${progId}")
    } catch {
        $cdr = New-Object -ComObject "\\\${progId}"
    }
    
    $cdr.Visible = $true
    
    # Cria um novo documento temporário no Corel
    $doc = $cdr.CreateDocument()
    
    # Configura tamanho da página baseado nos milímetros/polegadas desejados
    $doc.Unit = 4 # cdrMillimeter
    
    # Importa a imagem do usuário
    $activeLayer = $doc.ActiveLayer
    $importedShape = $activeLayer.Import("\\\${filePath.replace(/\\\\/g, '\\\\\\\\')}")
    
    # Centraliza o desenho
    $importedShape.AlignAndDistribute(3, 3, 1, 0, $false, 2) # Centraliza
    
    # Converte imagem para Bitmap na resolução alvo (300 ou 600 DPI) com perfil CMYK/RGB
    # Parâmetros: ColorMode, Dithered, Transparent, Resolution, AntiAliasing
    $bitmap = $importedShape.ConvertToBitmapEx(
        5, # cdrCMYKColorImage (DTF exige CMYK para canal de branco perfeito)
        $false, # Sem dither
        $true, # Manter transparência Alpha original
        \\\${settings.targetDpi}, # 300 ou 600 DPI
        $true # AntiAliasing ativo
    )
    
    # Aplica Sharpening se configurado (VBA Filter)
    if (\\\${settings.sharpenAmount} -gt 0) {
        $bitmap.Effects.Sharpen(\\\${settings.sharpenAmount}, 100)
    }
    
    # Prepara pasta de exportação
    if (!(Test-Path "\\\${outputDir.replace(/\\\\/g, '\\\\\\\\')}")) {
        New-Item -ItemType Directory -Force -Path "\\\${outputDir.replace(/\\\\/g, '\\\\\\\\')}"
    }
    
    # Configura e exporta no formato desejado
    $exportPath = "\\\${outputPath.replace(/\\\\/g, '\\\\\\\\')}"
    $exportFilter = $doc.ExportBitmap(
        $exportPath,
        774, # Tipo do Filtro correspondente ao formato (ex: PNG = 774, JPG = 775, etc)
        1, # Tipo de exportação
        1, # Manter dimensões
        0, 0, # Resolução automática
        \\\${settings.targetDpi}, \\\${settings.targetDpi}
    )
    
    # Fecha documento sem salvar para não poluir
    $doc.Close()
    
    echo "SUCCESS: \\\${exportPath}"
} catch {
    echo "ERROR: $_"
    exit 1
}
\`;

    const tempPsFile = path.join(process.env.TEMP || '.', \`corel_run_\${Date.now()}.ps1\`);
    fs.writeFileSync(tempPsFile, psScript, 'utf-8');

    exec(\`powershell -ExecutionPolicy Bypass -File "\${tempPsFile}"\`, (err, stdout, stderr) => {
      // Limpa script temporário
      try { fs.unlinkSync(tempPsFile); } catch(e) {}

      if (err || stderr) {
        reject(new Error(stderr || err.message));
      } else {
        if (stdout.includes("SUCCESS:")) {
          resolve({ outputPath });
        } else {
          reject(new Error(stdout || "Falha na automação do CorelDRAW. Verifique se o programa está ativo."));
        }
      }
    });
  });
}

module.exports = {
  detectCorelDRAW,
  processWithCorel
};`
  },
  {
    path: 'PrintReadyPro.bas',
    language: 'vb',
    description: 'Código VBA Puro para importação direta como Macro no CorelDRAW.',
    content: `' Macro Profissional CorelDRAW para Preparação DTF PrintReady Pro
' Desenvolvido para automatizar separação de cores, upscaling, e conversão a 300/600 DPI.
' Importe este módulo (.bas) no Editor VBA do seu CorelDRAW.

Public Sub PrepararImagemDTF_300DPI()
    PrepararImagem 300
End Sub

Public Sub PrepararImagemDTF_600DPI()
    PrepararImagem 600
End Sub

Private Sub PrepararImagem(ByVal Res As Long)
    Dim doc As Document
    Dim s As Shape
    Dim bmp As Shape
    Dim opt As StructImportOptions
    
    If ActiveDocument Is Nothing Then
        MsgBox "Abra ou crie um documento para executar a macro.", vbExclamation, "PrintReady Pro"
        Exit Sub
    End If
    
    Set doc = ActiveDocument
    
    If doc.Selection.Count = 0 Then
        MsgBox "Selecione a imagem importada para realizar a preparação DTF.", vbInformation, "PrintReady Pro"
        Exit Sub
    End If
    
    Set s = doc.Selection(1)
    
    On Error GoTo ErrorHandler
    doc.BeginCommandGroup "Preparar DTF PrintReady " & Res & " DPI"
    
    ' Converte imagem selecionada em Bitmap profissional para DTF (CMYK de 32 bits + Transparência)
    Set bmp = s.ConvertToBitmapEx(cdrCMYKColorImage, False, True, Res, cdrNormalAntiAliasing)
    
    ' Aplica filtro de nitidez automática para combater interpolação de upscaling
    bmp.Bitmap.Effects.Sharpen 25, 100
    
    doc.EndCommandGroup
    MsgBox "Imagem preparada com sucesso em " & Res & " DPI com CMYK e Canal Alpha preservados!", vbInformation, "PrintReady Pro"
    Exit Sub
    
ErrorHandler:
    doc.EndCommandGroup
    MsgBox "Erro ao processar imagem: " & Err.Description, vbCritical, "Erro PrintReady"
End Sub`
  },
  {
    path: 'README.md',
    language: 'markdown',
    description: 'Instruções de instalação e build do projeto no Windows.',
    content: `# PrintReady Pro - Desktop Setup Instructions

Siga os passos abaixo para executar ou compilar o PrintReady Pro localmente no seu computador com Windows e CorelDRAW.

## Pré-requisitos
1. **Node.js** (v18 ou superior instalado)
2. **CorelDRAW** instalado localmente (Versões 2019, 2021, 2024 ou 2025)
3. Windows PowerShell ativo

## Instalação Local
1. Copie toda a estrutura de pastas do projeto gerada pelo PrintReady Pro para uma pasta vazia.
2. Abra o terminal (Prompt de Comando ou PowerShell) nessa pasta.
3. Instale as dependências:
   \`\`\`bash
   npm install
   \`\`\`
4. Execute o aplicativo em modo desenvolvedor:
   \`\`\`bash
   npm start
   \`\`\`

## Gerando o Executável (.exe)
Para empacotar o software em um instalador desktop Windows leve e profissional:
\`\`\`bash
npm run build
\`\`\`
O instalador \`.exe\` será criado na pasta \`dist/\`.

## Solução de Problemas de Automação COM
- **Acesso Negado**: Certifique-se de executar o CorelDRAW e o PrintReady Pro com os mesmos privilégios (ambos como Usuário Normal ou ambos como Administrador).
- **Corel não inicia**: Verifique nas configurações se a versão selecionada corresponde à instalada.`
  }
];
