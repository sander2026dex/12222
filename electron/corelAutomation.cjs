/**
 * Módulo de Automação CorelDRAW para Windows via COM OLE Automation
 * Estabelece conexão direta com o CorelDRAW físico da máquina do usuário.
 */
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * Detecta as versões instaladas do CorelDRAW consultando as chaves COM do registro do Windows
 */
async function detectCorelDRAW() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve({
        success: false,
        versions: [],
        message: 'A automação nativa do CorelDRAW requer o sistema operacional Windows.'
      });
      return;
    }

    const versions = [
      { id: '2025', progId: 'CorelDRAW.Application.25' },
      { id: '2024', progId: 'CorelDRAW.Application.24' },
      { id: '2023', progId: 'CorelDRAW.Application.23' },
      { id: '2022', progId: 'CorelDRAW.Application.22' },
      { id: '2021', progId: 'CorelDRAW.Application.21' },
      { id: '2020', progId: 'CorelDRAW.Application.20' },
      { id: '2019', progId: 'CorelDRAW.Application.19' }
    ];

    // Cria um script PowerShell rápido para consultar se as chaves COM existem no Registro do Windows
    const checkScript = versions.map(v => 
      `$val = Get-ItemProperty -Path "HKLM:\\SOFTWARE\\Classes\\${v.progId}" -ErrorAction SilentlyContinue; if ($val) { echo "${v.id}" }`
    ).join('; ');

    exec(`powershell -NoProfile -Command "${checkScript}"`, (err, stdout) => {
      const found = stdout ? stdout.trim().split(/\r?\n/).filter(Boolean) : [];
      if (found.length > 0) {
        resolve({
          success: true,
          versions: found,
          active: found[0],
          message: `CorelDRAW Detectado: Versão ${found.join(', ')}`
        });
      } else {
        // Fallback: Verifica pasta padrão de instalação de 64-bits
        const defaultPath2024 = "C:\\Program Files\\Corel\\CorelDRAW Graphics Suite 2024";
        const defaultPath2025 = "C:\\Program Files\\Corel\\CorelDRAW Graphics Suite 2025";
        
        if (fs.existsSync(defaultPath2025)) {
          resolve({
            success: true,
            versions: ['2025'],
            active: '2025',
            message: 'CorelDRAW 2025 detectado via diretório de arquivos.'
          });
        } else if (fs.existsSync(defaultPath2024)) {
          resolve({
            success: true,
            versions: ['2024'],
            active: '2024',
            message: 'CorelDRAW 2024 detectado via diretório de arquivos.'
          });
        } else {
          resolve({
            success: false,
            versions: [],
            message: 'Nenhuma versão do CorelDRAW (2019-2025) identificada automaticamente. Certifique-se de que o CorelDRAW está instalado e registrado.'
          });
        }
      }
    });
  });
}

/**
 * Processa a imagem do usuário no CorelDRAW em tempo real
 */
async function processWithCorel(filePath, settings, onLogMessage) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      reject(new Error('A automação requer o sistema operacional Windows.'));
      return;
    }

    if (!filePath || !fs.existsSync(filePath)) {
      reject(new Error(`O arquivo de imagem original não foi encontrado: ${filePath}`));
      return;
    }

    const outputDir = settings.defaultSavePath || path.dirname(filePath);
    const ext = (settings.exportFormat || 'png').toLowerCase();
    const outputFileName = `PrintReady_${path.basename(filePath, path.extname(filePath))}.${ext}`;
    const outputPath = path.join(outputDir, outputFileName);
    
    // Define a classe COM adequada (ProgID)
    const progId = settings.corelVersion && settings.corelVersion !== 'auto' 
      ? `CorelDRAW.Application.${settings.corelVersion}` 
      : 'CorelDRAW.Application';

    onLogMessage(`[COM] Iniciando conexão com a classe COM do CorelDRAW: "${progId}"...`);

    // Script PowerShell para automação COM nativa do CorelDRAW
    const psScript = `
$ErrorActionPreference = "Stop"
try {
    # Conecta ao CorelDRAW ativo ou inicia um novo
    Write-Host "[COM] Conectando ao processo do CorelDRAW..."
    try {
        $cdr = [Runtime.InteropServices.Marshal]::GetActiveObject("${progId}")
        Write-Host "[COM] Conectado com sucesso ao CorelDRAW ativo."
    } catch {
        Write-Host "[COM] Inicializando nova instância do CorelDRAW..."
        $cdr = New-Object -ComObject "${progId}"
    }
    
    # Exibe a janela do CorelDRAW para feedback visual ao usuário
    $cdr.Visible = $true
    
    # Cria um novo documento em milímetros
    Write-Host "[COM] Criando documento de preparação DTF..."
    $doc = $cdr.CreateDocument()
    $doc.Unit = 4 # cdrMillimeter
    
    # Importa a imagem do usuário
    Write-Host "[COM] Importando arquivo de imagem original..."
    $activeLayer = $doc.ActiveLayer
    $importedShape = $activeLayer.Import("${filePath.replace(/\\/g, '\\\\')}")
    
    # Ajusta tamanho da página de acordo com a imagem se desejado, ou centraliza
    Write-Host "[COM] Alinhando estampa ao centro..."
    $importedShape.AlignAndDistribute(3, 3, 1, 0, $false, 2) # Centraliza na página
    
    # Converte imagem selecionada em Bitmap profissional para DTF (CMYK de 32 bits + Transparência)
    Write-Host "[COM] Convertendo estampa para Bitmap CMYK 32-bits (DPI: ${settings.targetDpi || 300})..."
    $colorMode = 5 # cdrCMYKColorImage (DTF exige CMYK para canal de branco perfeito)
    $bitmap = $importedShape.ConvertToBitmapEx(
        $colorMode, 
        $false, # Sem dither
        $true, # Manter transparência Alpha original (Fundo transparente)
        ${settings.targetDpi || 300}, # DPI Alvo (300 ou 600)
        $true # AntiAliasing ativo para bordas perfeitas
    )
    
    # Aplica filtro de nitidez automática para combater interpolação de upscaling se configurado
    if (${settings.sharpenAmount || 0} -gt 0) {
        Write-Host "[COM] Aplicando filtro de nitidez automática (${settings.sharpenAmount}%)..."
        $bitmap.Effects.Sharpen(${settings.sharpenAmount || 0}, 100)
    }
    
    # Prepara pasta de exportação se não existir
    if (!(Test-Path "${outputDir.replace(/\\/g, '\\\\')}")) {
        New-Item -ItemType Directory -Force -Path "${outputDir.replace(/\\/g, '\\\\')}" | Out-Null
    }
    
    # Configura e exporta no formato desejado
    Write-Host "[COM] Salvando estampa de alta definição..."
    $exportPath = "${outputPath.replace(/\\/g, '\\\\')}"
    
    # Escolha do filtro de exportação baseado no formato
    $filterType = 774 # PNG por padrão
    if ("${ext}" -eq "jpg" -or "${ext}" -eq "jpeg") {
        $filterType = 775
    } ElseIf ("${ext}" -eq "pdf") {
        $filterType = 13
    }
    
    $exportFilter = $doc.ExportBitmap(
        $exportPath,
        $filterType,
        1, # cdrCurrentSource
        1, # Manter dimensões
        0, 0, # Resolução automática
        ${settings.targetDpi || 300}, ${settings.targetDpi || 300}
    )
    
    # Fecha documento temporário sem salvar para manter o CorelDRAW limpo
    Write-Host "[COM] Fechando documento temporário..."
    $doc.Close()
    
    Write-Host "SUCCESS: $exportPath"
} catch {
    Write-Host "ERROR: $_"
    exit 1
}
`;

    const tempPsFile = path.join(process.env.TEMP || '.', `corel_automation_${Date.now()}.ps1`);
    fs.writeFileSync(tempPsFile, psScript, 'utf-8');

    const child = exec(`powershell -ExecutionPolicy Bypass -File "${tempPsFile}"`);

    child.stdout.on('data', (data) => {
      const msg = data.toString().trim();
      if (msg) {
        onLogMessage(msg);
      }
    });

    child.stderr.on('data', (data) => {
      const msg = data.toString().trim();
      if (msg) {
        onLogMessage(`[VBA-ERRO] ${msg}`);
      }
    });

    child.on('close', (code) => {
      try {
        fs.unlinkSync(tempPsFile);
      } catch (e) {}

      if (code === 0) {
        resolve({ outputPath });
      } else {
        reject(new Error('O script PowerShell de automação retornou um erro de execução. Verifique os logs.'));
      }
    });
  });
}

module.exports = {
  detectCorelDRAW,
  processWithCorel
};
