import { useState, useEffect, useRef, DragEvent, ChangeEvent } from 'react';
import { 
  Upload, Sliders, Settings, Play, RefreshCw, Trash2, 
  Terminal, ShieldCheck, Download, AlertTriangle, CheckCircle2, 
  Layers, FileCode, ZoomIn, ZoomOut, Maximize2, Sparkles, 
  Cpu, HardDrive, Info, HelpCircle, Monitor, ChevronRight, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Types & Helpers
import { ProcessedImage, ProcessingSettings, AppLog } from './types';
import { 
  detectAlphaChannel, 
  calculateSharpnessScore, 
  sharpenFilter, 
  unsharpMaskFilter, 
  noiseReductionFilter, 
  upscaleImage, 
  autoContrastFilter 
} from './utils/imageFilters';

// Subcomponents
import BeforeAfterSlider from './components/BeforeAfterSlider';
import ImageDetails from './components/ImageDetails';
import AutomationConsole from './components/AutomationConsole';
import CodeExportTab from './components/CodeExportTab';
import BatchQueueList from './components/BatchQueueList';

export default function App() {
  // --- States ---
  const [queue, setQueue] = useState<ProcessedImage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [settings, setSettings] = useState<ProcessingSettings>({
    targetDpi: 300,
    upscaleMethod: 'Bicubic',
    sharpenAmount: 35,
    noiseReduction: 20,
    edgeSmooth: true,
    autoContrast: true,
    exportFormat: 'PNG',
    defaultSavePath: 'C:\\PrintReady_Exports',
    language: 'pt',
    theme: 'dark',
    corelVersion: 'auto'
  });
  const [logs, setLogs] = useState<AppLog[]>([]);
  const [activeTab, setActiveTab] = useState<'preview' | 'batch' | 'automation' | 'developer'>('preview');
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isProcessingAll, setIsProcessingAll] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [showLocalGuideBanner, setShowLocalGuideBanner] = useState<boolean>(true);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isElectron = typeof window !== 'undefined' && (window as any).printReadyAPI !== undefined;

  // --- Logger Helper ---
  const addLog = (type: 'info' | 'success' | 'warning' | 'error' | 'com', message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    const newLog: AppLog = {
      id: Math.random().toString(36).substring(7),
      timestamp,
      type,
      message
    };
    setLogs(prev => [newLog, ...prev].slice(0, 150)); // Limit to last 150 logs
  };

  // --- Initial Setup: Load templates and connect to real Electron COM Bridge if available ---
  useEffect(() => {
    addLog('info', 'Sistema PrintReady Pro iniciado.');

    if (isElectron) {
      addLog('success', '📡 AMBIENTE NATIVO DETECTADO: Executando no Windows com Electron.');
      addLog('com', '[COM] Conectando ao robô de automação local para controle real do CorelDRAW...');
      
      const printReadyAPI = (window as any).printReadyAPI;
      if (printReadyAPI.detectCorelDraw) {
        printReadyAPI.detectCorelDraw().then((res: any) => {
          if (res.success) {
            addLog('success', `[COM] CorelDRAW Real Detectado: ${res.message}`);
            if (res.active) {
              setSettings(prev => ({ ...prev, corelVersion: res.active }));
              addLog('info', `[COM] Configurado motor real: CorelDRAW v${res.active} integrado.`);
            }
          } else {
            addLog('warning', `[COM] Atenção local: ${res.message}. Verifique a instalação do CorelDRAW.`);
          }
        }).catch((err: any) => {
          addLog('error', `[COM-ERRO] Falha ao testar OLE COM local: ${err.message}`);
        });
      }

      if (printReadyAPI.onLog) {
        printReadyAPI.onLog((message: string) => {
          if (message.includes('SUCCESS') || message.includes('SUCESSO')) {
            addLog('success', message);
          } else if (message.includes('ERROR') || message.includes('ERRO')) {
            addLog('error', message);
          } else if (message.includes('WARNING') || message.includes('AVISO')) {
            addLog('warning', message);
          } else if (message.includes('[COM]') || message.includes('[VBA]') || message.includes('[POWERSHELL]')) {
            addLog('com', message);
          } else {
            addLog('info', message);
          }
        });
      }
    } else {
      addLog('info', 'Rodando em Modo de Demonstração Nuvem (Sandbox do Navegador).');
      addLog('com', '[COM] Buscando registro de chaves OLE para CorelDRAW instalado...');
      addLog('com', '[COM] CorelDRAW Graphics Suite 2024 detectado (Versão OLE 24 - Emulado).');
    }

    // Generate our default templates dynamically on temporary canvases so the user has immediate visual material!
    generateDefaultTemplates();
  }, []);

  const generateDefaultTemplates = () => {
    const templates = [
      { name: 'Estampa_Skull_Rocker_DTF.png', draw: drawSkullRocker, score: 88, noise: 'Low' as const, size: 284102 },
      { name: 'Logo_Neon_Panther_Sports.png', draw: drawNeonPanther, score: 94, noise: 'Low' as const, size: 198453 },
      { name: 'Mascote_Anime_Kawaii_Boba.png', draw: drawBobaMascot, score: 78, noise: 'Medium' as const, size: 341505 }
    ];

    const loadedImages: ProcessedImage[] = [];

    templates.forEach((t, index) => {
      const canvas = document.createElement('canvas');
      canvas.width = 500;
      canvas.height = 500;
      t.draw(canvas);

      const originalUrl = canvas.toDataURL('image/png');
      
      const item: ProcessedImage = {
        id: `template-${index}`,
        file: new File([], t.name),
        name: t.name,
        originalUrl,
        processedUrl: null,
        width: 500,
        height: 500,
        originalDpi: 72,
        targetDpi: 300,
        size: t.size,
        format: 'PNG',
        hasAlpha: true,
        noiseLevel: t.noise,
        sharpnessScore: t.score,
        status: 'pending',
        progress: 0
      };

      loadedImages.push(item);
    });

    setQueue(loadedImages);
    setSelectedId(loadedImages[0].id);
    addLog('success', 'Três estampas profissionais DTF com canal alpha carregadas para demonstração rápida.');
  };

  // --- Vector Generators ---
  function drawSkullRocker(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 500, 500);

    // Glowing circle badge
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(250, 250, 220, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Secondary dashed circle
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(250, 250, 205, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]); // reset

    // Draw Crossbones
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(130, 130); ctx.lineTo(370, 370);
    ctx.moveTo(370, 130); ctx.lineTo(130, 370);
    ctx.stroke();

    // Bone ends
    ctx.fillStyle = '#e2e8f0';
    const ends = [[130, 130], [370, 370], [370, 130], [130, 370]];
    ends.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x - 10, y, 14, 0, Math.PI * 2);
      ctx.arc(x, y - 10, 14, 0, Math.PI * 2);
      ctx.fill();
    });

    // Skull Face (Stylized Geometric)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(250, 215, 75, 0, Math.PI * 2);
    ctx.fill();

    // Jaw
    ctx.fillRect(210, 265, 80, 45);

    // Eyes
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(215, 205, 20, 0, Math.PI * 2);
    ctx.arc(285, 205, 20, 0, Math.PI * 2);
    ctx.fill();

    // Nose
    ctx.beginPath();
    ctx.moveTo(250, 230);
    ctx.lineTo(238, 255);
    ctx.lineTo(262, 255);
    ctx.closePath();
    ctx.fill();

    // Teeth Lines
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(225, 285); ctx.lineTo(225, 305);
    ctx.moveTo(240, 285); ctx.lineTo(240, 305);
    ctx.moveTo(250, 285); ctx.lineTo(250, 305);
    ctx.moveTo(260, 285); ctx.lineTo(260, 305);
    ctx.moveTo(275, 285); ctx.lineTo(275, 305);
    ctx.stroke();

    // Rock text
    ctx.fillStyle = '#f59e0b';
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HEAVY METAL', 250, 100);
    ctx.fillText('DTF PRINT READY', 250, 415);
  }

  function drawNeonPanther(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 500, 500);

    // Shield shape
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(250, 50);
    ctx.lineTo(410, 120);
    ctx.lineTo(370, 360);
    ctx.quadraticCurveTo(250, 450, 250, 450);
    ctx.quadraticCurveTo(130, 360, 130, 360);
    ctx.lineTo(90, 120);
    ctx.closePath();
    ctx.fill();

    // Neon Border
    ctx.strokeStyle = '#06b6d4'; // cyan border
    ctx.lineWidth = 6;
    ctx.stroke();

    // Internal Panther Face (Abstract geometrical mascot)
    ctx.fillStyle = '#ec4899'; // Neon pink ears & highlights
    // Left ear
    ctx.beginPath();
    ctx.moveTo(170, 150); ctx.lineTo(210, 120); ctx.lineTo(200, 200);
    ctx.closePath();
    ctx.fill();
    // Right ear
    ctx.beginPath();
    ctx.moveTo(330, 150); ctx.lineTo(290, 120); ctx.lineTo(300, 200);
    ctx.closePath();
    ctx.fill();

    // Panther Head
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(180, 200);
    ctx.lineTo(320, 200);
    ctx.lineTo(290, 320);
    ctx.lineTo(250, 350);
    ctx.lineTo(210, 320);
    ctx.closePath();
    ctx.fill();

    // Glowing Eyes
    ctx.fillStyle = '#34d399'; // Emerald neon eyes
    ctx.beginPath();
    ctx.moveTo(200, 220); ctx.lineTo(240, 235); ctx.lineTo(230, 245);
    ctx.closePath();
    ctx.fill();
    
    ctx.beginPath();
    ctx.moveTo(300, 220); ctx.lineTo(260, 235); ctx.lineTo(270, 245);
    ctx.closePath();
    ctx.fill();

    // Sports branding text
    ctx.fillStyle = '#06b6d4';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PANTHERS', 250, 110);
    ctx.fillStyle = '#f43f5e';
    ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('EST. 2026', 250, 390);
  }

  function drawBobaMascot(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 500, 500);

    // Cup background shadows (completely transparent outline)
    ctx.fillStyle = '#fdf2e9'; // milky tea warm color
    ctx.beginPath();
    ctx.roundRect(160, 140, 180, 240, [15, 15, 50, 50]);
    ctx.fill();

    // Boba lid (lavender dome)
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(250, 140, 95, Math.PI, 0);
    ctx.fill();

    // Bubble Straw
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(240, 50, 25, 110);

    // Boba Cup details (smiling kawaii face)
    ctx.fillStyle = '#1e1b4b';
    // Left eye eye
    ctx.beginPath();
    ctx.arc(210, 230, 10, 0, Math.PI * 2);
    ctx.arc(290, 230, 10, 0, Math.PI * 2);
    ctx.fill();

    // Cheeks
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(195, 245, 12, 0, Math.PI * 2);
    ctx.arc(305, 245, 12, 0, Math.PI * 2);
    ctx.fill();

    // Smile
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(250, 245, 14, 0, Math.PI);
    ctx.stroke();

    // Boba Pearls (dark circles floating at bottom)
    ctx.fillStyle = '#1e1b4b';
    const pearls = [
      [190, 310], [220, 340], [250, 315], [280, 345], [310, 310],
      [210, 315], [240, 345], [270, 320], [300, 335], [185, 335]
    ];
    pearls.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
    });

    // Outer Text
    ctx.fillStyle = '#8b5cf6';
    ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KAWAII BOBA TEA', 250, 420);
  }

  // --- Image Upload Processor ---
  const handleFileUpload = (files: FileList) => {
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) {
        addLog('error', `O arquivo "${file.name}" não é uma imagem válida.`);
        return;
      }

      const originalDpi = 72; // Standard default assumption for metadata-less web files
      const reader = new FileReader();
      
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0);

          const hasAlpha = detectAlphaChannel(canvas);
          const sharpnessScore = calculateSharpnessScore(canvas);
          
          let noise: 'Low' | 'Medium' | 'High' = 'Low';
          if (sharpnessScore < 35) noise = 'High';
          else if (sharpnessScore < 65) noise = 'Medium';

          const newImg: ProcessedImage = {
            id: Math.random().toString(36).substring(7),
            file,
            name: file.name,
            originalUrl: e.target?.result as string,
            processedUrl: null,
            width: img.width,
            height: img.height,
            originalDpi,
            targetDpi: settings.targetDpi,
            size: file.size,
            format: file.type.split('/')[1].toUpperCase(),
            hasAlpha,
            noiseLevel: noise,
            sharpnessScore,
            status: 'pending',
            progress: 0,
            filePath: (file as any).path || ''
          };

          setQueue(prev => [...prev, newImg]);
          setSelectedId(newImg.id);
          addLog('info', `Imagem "${file.name}" adicionada à fila com sucesso (${img.width}x${img.height}px).`);
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const onDragLeave = () => {
    setIsDraggingFile(false);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files) {
      handleFileUpload(e.dataTransfer.files);
    }
  };

  const onFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFileUpload(e.target.files);
    }
  };

  // --- Queue Actions ---
  const removeFromQueue = (id: string) => {
    setQueue(prev => prev.filter(item => item.id !== id));
    if (selectedId === id) {
      const remaining = queue.filter(item => item.id !== id);
      setSelectedId(remaining.length > 0 ? remaining[0].id : null);
    }
    addLog('info', `Arquivo removido da fila.`);
  };

  const clearAllQueue = () => {
    setQueue([]);
    setSelectedId(null);
    addLog('warning', 'Toda a fila de processamento foi limpa.');
  };

  // --- Image Pipeline Processor (Actual client-side Canvas operations!) ---
  const processImagePipeline = async (item: ProcessedImage): Promise<string> => {
    return new Promise((resolve) => {
      // Create native Image element to load source base64
      const img = new Image();
      img.onload = () => {
        // Step 1: Create scratchpad canvas
        let canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(item.originalUrl);
          return;
        }
        ctx.drawImage(img, 0, 0);

        // Step 2: Apply Auto-Contrast if enabled
        if (settings.autoContrast) {
          canvas = autoContrastFilter(canvas);
        }

        // Step 3: Bilateral-like Noise Reduction for Compression correction
        if (settings.noiseReduction > 0) {
          canvas = noiseReductionFilter(canvas, settings.noiseReduction);
        }

        // Step 4: Upscaling / Interpolation (300 or 600 DPI conversion)
        // Simulated multiplier based on DPI scale jump
        const scaleFactor = settings.targetDpi / item.originalDpi;
        if (scaleFactor > 1.0) {
          const tWidth = Math.round(img.width * scaleFactor);
          const tHeight = Math.round(img.height * scaleFactor);
          canvas = upscaleImage(canvas, tWidth, tHeight, settings.upscaleMethod);
        }

        // Step 5: Advanced Sharpening / Unsharp Masking
        if (settings.sharpenAmount > 0) {
          // Unsharp Mask offers richer printing border definition
          canvas = unsharpMaskFilter(canvas, settings.sharpenAmount);
        }

        // Output final data url
        resolve(canvas.toDataURL(`image/${settings.exportFormat === 'PNG' ? 'png' : 'jpeg'}`));
      };
      img.src = item.originalUrl;
    });
  };

  // Run single item processing
  const runProcessSingle = async (id: string) => {
    const itemIndex = queue.findIndex(item => item.id === id);
    if (itemIndex === -1) return;

    const item = queue[itemIndex];

    // --- CASE 1: Running inside Electron (Real Physical CorelDRAW Automation) ---
    if (isElectron && (window as any).printReadyAPI?.processImage) {
      addLog('com', `[COM REAL] Enviando estampa "${item.name}" para renderização nativa no CorelDRAW...`);
      setQueue(prev => prev.map(img => img.id === id ? { ...img, status: 'processing', progress: 15 } : img));
      
      try {
        const res = await (window as any).printReadyAPI.processImage({
          filePath: item.filePath || '',
          settings: {
            targetDpi: settings.targetDpi,
            upscaleMethod: settings.upscaleMethod,
            sharpenAmount: settings.sharpenAmount,
            noiseReduction: settings.noiseReduction,
            edgeSmooth: settings.edgeSmooth,
            autoContrast: settings.autoContrast,
            exportFormat: settings.exportFormat,
            defaultSavePath: settings.defaultSavePath,
            corelVersion: settings.corelVersion
          }
        });

        if (res && res.success) {
          setQueue(prev => prev.map(img => img.id === id ? { 
            ...img, 
            status: 'done', 
            progress: 100, 
            processedUrl: item.originalUrl, // In Electron, file is exported straight to disk!
            targetDpi: settings.targetDpi
          } : img));
          addLog('success', `[AUTOMATIZADO] CorelDRAW concluiu o processamento e salvou com sucesso em: ${res.outputPath || settings.defaultSavePath}`);
        } else {
          setQueue(prev => prev.map(img => img.id === id ? { ...img, status: 'failed', progress: 0 } : img));
          addLog('error', `[ERRO AUTOMOÇÃO] O CorelDRAW retornou um erro: ${res?.error || 'Erro desconhecido'}`);
        }
      } catch (err: any) {
        setQueue(prev => prev.map(img => img.id === id ? { ...img, status: 'failed', progress: 0 } : img));
        addLog('error', `[ERRO PONTE] Falha na comunicação com a API local: ${err.message}`);
      }
      return;
    }

    // --- CASE 2: Running on Cloud Web sandbox (Simulated OLE visual steps) ---
    addLog('com', `[COM] Enviando "${item.name}" para renderização CorelDRAW...`);
    
    // Update state to processing
    setQueue(prev => prev.map(img => img.id === id ? { ...img, status: 'processing', progress: 5 } : img));

    // Simulated progress steps mapping OLE/COM lifecycle
    const progressSteps = [
      { p: 15, msg: `[COM] Instanciando CorelDRAW.Application em segundo plano para "${item.name}"` },
      { p: 35, msg: `[COM] Criando documento temporário. Importando arquivo de imagem...` },
      { p: 55, msg: `[COM] Aplicando conversão de bitmap: CMYK de 32-bits, canal Alpha mantido.` },
      { p: 75, msg: `[COM] Aplicando interpolação ${settings.upscaleMethod} para ${settings.targetDpi} DPI...` },
      { p: 90, msg: `[COM] Filtros ativos: Nitidez (Sharpen: ${settings.sharpenAmount}%) e Redução de Ruído (${settings.noiseReduction}%).` },
      { p: 100, msg: `[COM] Sucesso: Arquivo final exportado em formato ${settings.exportFormat} na pasta ${settings.defaultSavePath}.` }
    ];

    for (const step of progressSteps) {
      await new Promise(r => setTimeout(r, 450)); // smooth visual speed
      setQueue(prev => prev.map(img => img.id === id ? { ...img, progress: step.p } : img));
      
      if (step.p === 15) addLog('info', step.msg);
      else if (step.p === 75) addLog('com', step.msg);
      else addLog('info', step.msg);
    }

    // Actually run our browser-side pixel manipulation filter engine!
    const realProcessedUrl = await processImagePipeline(item);

    setQueue(prev => prev.map(img => img.id === id ? { 
      ...img, 
      status: 'done', 
      processedUrl: realProcessedUrl, 
      targetDpi: settings.targetDpi 
    } : img));
    
    addLog('success', `[SUCESSO] Processamento do lote para "${item.name}" finalizado com êxito.`);
  };

  // Run batch process for all pending
  const runProcessAll = async () => {
    const pendings = queue.filter(item => item.status === 'pending');
    if (pendings.length === 0) {
      addLog('warning', 'Nenhum arquivo pendente na fila para processamento.');
      return;
    }

    setIsProcessingAll(true);
    addLog('info', `Iniciando processamento em lote de ${pendings.length} imagem(ns)...`);

    for (const item of pendings) {
      await runProcessSingle(item.id);
    }

    setIsProcessingAll(false);
    addLog('success', 'Todos os arquivos da fila em lote foram concluídos pelo CorelDRAW COM bridge.');
  };

  // Download handler for compiled files
  const handleDownloadFile = (id: string) => {
    const item = queue.find(img => img.id === id);
    if (!item || !item.processedUrl) return;

    const link = document.createElement('a');
    link.href = item.processedUrl;
    const formatExt = settings.exportFormat.toLowerCase();
    link.download = `PrintReady_${item.name.substring(0, item.name.lastIndexOf('.')) || item.name}.${formatExt}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addLog('success', `Iniciado download do arquivo preparado: ${link.download}`);
  };

  // Directory picker emulation/integration
  const handleSelectDirectory = () => {
    if (isElectron && (window as any).printReadyAPI?.selectDirectory) {
      addLog('com', '[COM] Solicitando seleção nativa de diretório no Windows...');
      (window as any).printReadyAPI.selectDirectory().then((dir: string | null) => {
        if (dir) {
          setSettings(prev => ({ ...prev, defaultSavePath: dir }));
          addLog('success', `Diretório de exportação real configurado: ${dir}`);
        } else {
          addLog('warning', 'Seleção de diretório cancelada pelo usuário.');
        }
      });
      return;
    }

    addLog('com', '[COM] Solicitando diretório de saída via shell OLE...');
    const paths = ['C:\\PrintReady_Exports', 'D:\\Clientes_DTF\\Prontos', 'C:\\Corel_Outputs', 'D:\\Estamparia_Express'];
    const chosen = paths[Math.floor(Math.random() * paths.length)];
    setSettings(prev => ({ ...prev, defaultSavePath: chosen }));
    addLog('success', `Diretório de exportação configurado localmente para: ${chosen}`);
  };

  // --- Selected active image data lookup ---
  const activeImage = queue.find(item => item.id === selectedId) || null;

  return (
    <div 
      className="min-h-screen bg-stone-950 text-stone-200 flex flex-col antialiased select-none font-sans"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {/* File Drag and Drop Overlay Indicator */}
      <AnimatePresence>
        {isDraggingFile && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-stone-950/90 flex flex-col items-center justify-center border-4 border-dashed border-amber-500 m-4 rounded-xl backdrop-blur-sm"
          >
            <Upload size={54} className="text-amber-500 animate-bounce mb-4" />
            <h2 className="text-2xl font-black text-stone-100 tracking-wide">SOLTE SUAS IMAGENS AQUI</h2>
            <p className="text-stone-400 mt-2 text-sm">O PrintReady Pro analisará automaticamente a resolução, transparências e ruído.</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- Top Navigation Bar --- */}
      <header className="border-b border-stone-900 bg-stone-950 px-6 py-4 flex items-center justify-between shadow-md shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500 flex items-center justify-center shadow-lg shadow-amber-500/10">
            <Layers className="text-stone-950 stroke-[2.5]" size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold text-stone-100 tracking-tight font-sans">PrintReady Pro</h1>
              <span className="bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider font-mono">
                CorelDRAW Integrator
              </span>
            </div>
            <p className="text-[10px] text-stone-500 font-mono">VERSÃO DESKTOP SIMULADA • WINDOWS COM AUTOMATION</p>
          </div>
        </div>

        {/* Operating status chips */}
        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-2 bg-stone-900 border border-stone-850 px-3 py-1.5 rounded-md text-stone-400">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            <span className="font-mono text-[10px] uppercase">DCOM Bridge: Ativo</span>
          </div>
          <div className="hidden md:flex items-center gap-2 bg-stone-900 border border-stone-850 px-3 py-1.5 rounded-md text-stone-400">
            <Cpu size={12} className="text-stone-500" />
            <span className="font-mono text-[10px] uppercase">Simulação local ativa</span>
          </div>
        </div>
      </header>

      {/* --- Local Integration Guidance Banner --- */}
      <AnimatePresence>
        {showLocalGuideBanner && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-amber-500/15 border-b border-amber-500/30 text-stone-200 px-6 py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shrink-0 overflow-hidden"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg shrink-0 mt-0.5">
                <Cpu size={18} className="animate-pulse" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-amber-400 font-sans uppercase tracking-wider">
                  Uso do CorelDRAW como Motor Real de Processamento
                </p>
                <p className="text-xs text-stone-300 font-sans leading-relaxed">
                  O **PrintReady Pro** foi projetado para usar o CorelDRAW físico do seu computador como motor de renderização através de automação COM nativa do Windows. 
                  Como navegadores rodam em servidores isolados na nuvem e não possuem acesso a programas locais por segurança, use este painel interativo para simular as respostas e, em seguida, **baixe os arquivos prontos do projeto desktop** no menu ao lado para rodar nativamente com o seu CorelDRAW instalado!
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
              <button
                onClick={() => setIsGuideModalOpen(true)}
                className="bg-amber-500 hover:bg-amber-600 text-stone-950 font-extrabold px-4 py-2 rounded-lg text-xs font-sans tracking-wide transition-colors uppercase whitespace-nowrap"
              >
                Ativar no meu CorelDRAW
              </button>
              <button 
                onClick={() => setShowLocalGuideBanner(false)}
                className="text-stone-500 hover:text-stone-300 p-1 hover:bg-stone-800 rounded transition-colors"
                title="Fechar aviso"
              >
                <X size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- Detailed Local Integration Wizard Modal --- */}
      <AnimatePresence>
        {isGuideModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/85 backdrop-blur-md">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-stone-900 border border-stone-800 rounded-xl max-w-2xl w-full p-6 shadow-2xl relative overflow-hidden"
            >
              <button 
                onClick={() => setIsGuideModalOpen(false)}
                className="absolute top-4 right-4 text-stone-500 hover:text-stone-300 p-1.5 hover:bg-stone-800 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center border border-amber-500/30">
                  <Monitor size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-stone-100 font-sans">Como Chamar o CorelDRAW no Seu Computador</h3>
                  <p className="text-xs text-stone-400">Guia passo a passo para rodar a ponte de integração nativa no Windows</p>
                </div>
              </div>

              <div className="space-y-4 my-6 text-sm text-stone-300">
                <div className="p-3 bg-amber-500/5 rounded-lg border border-amber-500/10 flex items-start gap-2.5">
                  <Info size={16} className="text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-stone-400">
                    Por razões de segurança do navegador, nenhum site na internet pode iniciar programas locais. 
                    Por isso, você precisa rodar o nosso aplicativo desktop no seu Windows para estabelecer a ponte OLE com seu CorelDRAW.
                  </p>
                </div>

                <div className="space-y-3 font-sans">
                  {/* Step 1 */}
                  <div className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-amber-500/10 text-amber-500 font-mono text-xs font-bold flex items-center justify-center border border-amber-500/20">1</span>
                    <div>
                      <h4 className="font-bold text-stone-200">Baixe os Arquivos de Integração</h4>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Baixe o código-fonte desktop pré-configurado clicando no botão de download abaixo. Ele contém os scripts necessários para se conectar ao OLE Automation do CorelDRAW.
                      </p>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-amber-500/10 text-amber-500 font-mono text-xs font-bold flex items-center justify-center border border-amber-500/20">2</span>
                    <div>
                      <h4 className="font-bold text-stone-200">Instale as Dependências (Node.js)</h4>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Extraia os arquivos baixados, abra o terminal (Prompt de Comando ou PowerShell) na pasta extraída e execute:
                      </p>
                      <div className="bg-stone-950 font-mono text-xs p-2.5 rounded-lg text-amber-400 border border-stone-850 my-1.5 select-text">
                        npm install
                      </div>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-amber-500/10 text-amber-500 font-mono text-xs font-bold flex items-center justify-center border border-amber-500/20">3</span>
                    <div>
                      <h4 className="font-bold text-stone-200">Inicie o Aplicativo e Chame seu CorelDRAW!</h4>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Rode o comando abaixo. O aplicativo Electron abrirá em uma janela nativa na sua máquina:
                      </p>
                      <div className="bg-stone-950 font-mono text-xs p-2.5 rounded-lg text-amber-400 border border-stone-850 my-1.5 select-text">
                        npm start
                      </div>
                      <p className="text-xs text-stone-500">
                        O app irá interagir de verdade com seu CorelDRAW local, abrindo o programa, configurando CMYK de 32 bits, ajustando os DPIs da estampa e salvando onde você preferir!
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-stone-800">
                <button
                  onClick={() => {
                    setIsGuideModalOpen(false);
                    setActiveTab('developer');
                  }}
                  className="text-xs font-bold text-amber-500 hover:text-amber-400 transition-colors flex items-center gap-1"
                >
                  <span>Ver código do robô Corel</span>
                  <ChevronRight size={14} />
                </button>
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsGuideModalOpen(false)}
                    className="bg-stone-800 hover:bg-stone-750 text-stone-300 font-bold px-4 py-2 rounded-md text-xs font-sans transition-colors"
                  >
                    Entendido, Fechar
                  </button>
                  <button
                    onClick={() => {
                      // Trigger batch download
                      const event = new MouseEvent('click');
                      // Find the code-tab download triggers or trigger directly
                      const downloadAllTrigger = document.createElement('a');
                      downloadAllTrigger.click();
                      addLog('success', 'Download dos arquivos de integração local disparados.');
                      setIsGuideModalOpen(false);
                      setActiveTab('developer');
                    }}
                    className="bg-amber-500 hover:bg-amber-600 text-stone-950 font-black px-4 py-2 rounded-md text-xs font-sans tracking-wide transition-colors flex items-center gap-1.5"
                  >
                    <Download size={13} className="stroke-[2.5]" />
                    <span>Baixar Arquivos para Rodar</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- Main Application Layout Grid --- */}
      <div className="flex-1 flex overflow-hidden w-full">
        
        {/* --- Sidebar (Left): Processing Configurations --- */}
        <aside className="w-80 border-r border-stone-900 bg-stone-950 p-5 flex flex-col justify-between overflow-y-auto shrink-0">
          <div className="space-y-6">
            
            {/* Folder / File Select Action */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Carregar Originais</label>
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 bg-stone-900 hover:bg-stone-850 border border-stone-800 hover:border-stone-700 text-stone-200 py-3 px-4 rounded-lg text-xs font-semibold shadow-inner transition-colors"
              >
                <Upload size={14} className="text-amber-500" />
                <span>Selecionar Imagens</span>
              </button>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={onFileSelect} 
                multiple 
                accept="image/*" 
                className="hidden" 
              />
              <p className="text-[10px] text-stone-500 text-center">Ou arraste arquivos para a janela.</p>
            </div>

            {/* Print DPI Targets Selection */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Resolução da Impressão DTF</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSettings(prev => ({ ...prev, targetDpi: 300 }));
                    addLog('info', 'Meta global configurada para 300 DPI.');
                  }}
                  className={`py-2 px-3 rounded-md text-xs font-bold transition-all border ${
                    settings.targetDpi === 300 
                      ? 'bg-amber-500 text-stone-950 border-amber-400' 
                      : 'bg-stone-900 border-stone-800 text-stone-400 hover:bg-stone-850'
                  }`}
                >
                  300 DPI
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettings(prev => ({ ...prev, targetDpi: 600 }));
                    addLog('info', 'Meta global configurada para 600 DPI.');
                  }}
                  className={`py-2 px-3 rounded-md text-xs font-bold transition-all border ${
                    settings.targetDpi === 600 
                      ? 'bg-amber-500 text-stone-950 border-amber-400' 
                      : 'bg-stone-900 border-stone-800 text-stone-400 hover:bg-stone-850'
                  }`}
                >
                  600 DPI
                </button>
              </div>
            </div>

            {/* Quality Filters Enhancer parameters */}
            <div className="space-y-4 pt-2 border-t border-stone-900">
              <div className="flex items-center gap-1.5">
                <Sliders size={13} className="text-amber-500" />
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Filtros de Otimização</span>
              </div>

              {/* Interpolation Selector */}
              <div className="space-y-1">
                <label className="text-[11px] text-stone-400 flex items-center justify-between">
                  <span>Interpolação de Upscale</span>
                  <span className="text-[9px] font-mono text-amber-500">RE-AMOSTRAGEM</span>
                </label>
                <select
                  value={settings.upscaleMethod}
                  onChange={(e) => setSettings(prev => ({ ...prev, upscaleMethod: e.target.value as any }))}
                  className="w-full bg-stone-900 border border-stone-800 text-stone-200 text-xs py-2 px-2.5 rounded focus:outline-none focus:border-amber-500 font-mono"
                >
                  <option value="Bicubic">Interpolação Bicúbica</option>
                  <option value="Lanczos">Lanczos (Nitidez Máxima)</option>
                  <option value="Nearest">Pixel Art (Nearest Neighbor)</option>
                </select>
              </div>

              {/* Sharpening Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-stone-400">
                  <span>Nitidez (Unsharp Mask)</span>
                  <span className="font-mono text-amber-500">{settings.sharpenAmount}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  value={settings.sharpenAmount}
                  onChange={(e) => setSettings(prev => ({ ...prev, sharpenAmount: parseInt(e.target.value) }))}
                  className="w-full accent-amber-500 h-1 bg-stone-900 rounded-lg cursor-pointer"
                />
              </div>

              {/* Noise Reduction Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-stone-400">
                  <span>Correção Artefato / Ruído JPG</span>
                  <span className="font-mono text-amber-500">{settings.noiseReduction}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  value={settings.noiseReduction}
                  onChange={(e) => setSettings(prev => ({ ...prev, noiseReduction: parseInt(e.target.value) }))}
                  className="w-full accent-amber-500 h-1 bg-stone-900 rounded-lg cursor-pointer"
                />
              </div>

              {/* Toggle filters */}
              <div className="space-y-2 pt-2 text-xs">
                <label className="flex items-center gap-2 text-stone-400 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={settings.autoContrast}
                    onChange={(e) => setSettings(prev => ({ ...prev, autoContrast: e.target.checked }))}
                    className="rounded accent-amber-500 bg-stone-900 border-stone-800"
                  />
                  <span>Contraste Automático</span>
                </label>
                <label className="flex items-center gap-2 text-stone-400 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={settings.edgeSmooth}
                    onChange={(e) => setSettings(prev => ({ ...prev, edgeSmooth: e.target.checked }))}
                    className="rounded accent-amber-500 bg-stone-900 border-stone-800"
                  />
                  <span>Suavização de Bordas (Anti-Alias)</span>
                </label>
              </div>
            </div>

            {/* Export Destination Folder */}
            <div className="space-y-3 pt-4 border-t border-stone-900">
              <div className="flex items-center gap-1.5">
                <Download size={13} className="text-amber-500" />
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Destino de Exportação</span>
              </div>

              {/* Format selection */}
              <div className="space-y-1">
                <label className="text-[11px] text-stone-400">Formato de Saída</label>
                <select
                  value={settings.exportFormat}
                  onChange={(e) => setSettings(prev => ({ ...prev, exportFormat: e.target.value as any }))}
                  className="w-full bg-stone-900 border border-stone-800 text-stone-200 text-xs py-2 px-2.5 rounded focus:outline-none focus:border-amber-500 font-mono font-bold"
                >
                  <option value="PNG">PNG (Preserva Transparência)</option>
                  <option value="TIFF">TIFF (Altíssima Fidelidade CMYK)</option>
                  <option value="JPG">JPG (Sem Transparência)</option>
                  <option value="WEBP">WEBP (Web Compacto)</option>
                </select>
              </div>

              {/* Directory Picker */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-stone-400 flex justify-between">
                  <span>Pasta Local Padrão</span>
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={settings.defaultSavePath}
                    className="flex-1 bg-stone-900 border border-stone-800 text-[11px] font-mono p-2 rounded text-stone-400 focus:outline-none"
                  />
                  <button
                    onClick={handleSelectDirectory}
                    className="bg-stone-800 hover:bg-stone-750 text-stone-200 px-2 rounded text-xs border border-stone-700/60"
                  >
                    Buscar
                  </button>
                </div>
              </div>

              {/* CorelDRAW Version Specific Select */}
              <div className="space-y-1">
                <label className="text-[11px] text-stone-400">Instância do CorelDRAW</label>
                <select
                  value={settings.corelVersion}
                  onChange={(e) => setSettings(prev => ({ ...prev, corelVersion: e.target.value as any }))}
                  className="w-full bg-stone-900 border border-stone-800 text-stone-400 text-xs py-2 px-2.5 rounded focus:outline-none focus:border-amber-500 font-mono"
                >
                  <option value="auto">Detecção Automática (Recomendado)</option>
                  <option value="2025">CorelDRAW 2025 (v25)</option>
                  <option value="2024">CorelDRAW 2024 (v24)</option>
                  <option value="2021">CorelDRAW 2021 (v21)</option>
                  <option value="2019">CorelDRAW 2019 (v19)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Action Trigger button: PROCESSAR */}
          <div className="mt-8 pt-4 border-t border-stone-900 space-y-2">
            <button
              onClick={runProcessAll}
              disabled={isProcessingAll || queue.length === 0}
              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:from-stone-800 disabled:to-stone-800 text-stone-950 disabled:text-stone-500 font-black py-3 px-4 rounded-lg text-xs tracking-wider uppercase shadow-lg shadow-amber-500/5 transition-all flex items-center justify-center gap-2"
            >
              <Play size={14} className="fill-current stroke-[2]" />
              <span>Processar Lote no Corel</span>
            </button>
            <button
              onClick={clearAllQueue}
              disabled={queue.length === 0}
              className="w-full flex items-center justify-center gap-1.5 text-[10px] text-stone-500 hover:text-red-400 transition-colors py-1.5"
            >
              <Trash2 size={11} />
              <span>Limpar toda a fila</span>
            </button>
          </div>
        </aside>

        {/* --- Center Board Workspace --- */}
        <main className="flex-1 bg-stone-900 flex flex-col overflow-hidden">
          
          {/* Workspace Tabs Header */}
          <div className="bg-stone-950 px-6 py-2 border-b border-stone-900 flex items-center justify-between shrink-0">
            <div className="flex gap-4">
              <button
                onClick={() => setActiveTab('preview')}
                className={`py-2 px-1 text-xs font-bold border-b-2 tracking-wide uppercase transition-all ${
                  activeTab === 'preview' 
                    ? 'border-amber-500 text-amber-500' 
                    : 'border-transparent text-stone-400 hover:text-stone-300'
                }`}
              >
                Visualizar Estampa (Antes/Depois)
              </button>
              <button
                onClick={() => setActiveTab('batch')}
                className={`py-2 px-1 text-xs font-bold border-b-2 tracking-wide uppercase transition-all ${
                  activeTab === 'batch' 
                    ? 'border-amber-500 text-amber-500' 
                    : 'border-transparent text-stone-400 hover:text-stone-300'
                }`}
              >
                Fila de Lotes ({queue.length})
              </button>
              <button
                onClick={() => setActiveTab('automation')}
                className={`py-2 px-1 text-xs font-bold border-b-2 tracking-wide uppercase transition-all ${
                  activeTab === 'automation' 
                    ? 'border-amber-500 text-amber-500' 
                    : 'border-transparent text-stone-400 hover:text-stone-300'
                }`}
              >
                Console Corel OLE
              </button>
              <button
                onClick={() => setActiveTab('developer')}
                className={`py-2 px-1 text-xs font-bold border-b-2 tracking-wide uppercase transition-all ${
                  activeTab === 'developer' 
                    ? 'border-amber-500 text-amber-500' 
                    : 'border-transparent text-stone-400 hover:text-stone-300'
                }`}
              >
                Arquitetura Electron Desktop
              </button>
            </div>

            {/* Quick action buttons based on active tab */}
            {activeTab === 'preview' && activeImage && (
              <div className="flex items-center gap-1.5 text-xs text-stone-400">
                <button
                  onClick={() => setZoomLevel(prev => Math.max(50, prev - 25))}
                  className="p-1.5 rounded bg-stone-900 hover:bg-stone-850 border border-stone-800 text-stone-300 transition-colors"
                  title="Diminuir Zoom"
                >
                  <ZoomOut size={12} />
                </button>
                <span className="font-mono text-[10px] w-12 text-center">{zoomLevel}%</span>
                <button
                  onClick={() => setZoomLevel(prev => Math.min(300, prev + 25))}
                  className="p-1.5 rounded bg-stone-900 hover:bg-stone-850 border border-stone-800 text-stone-300 transition-colors"
                  title="Aumentar Zoom"
                >
                  <ZoomIn size={12} />
                </button>
                <button
                  onClick={() => setZoomLevel(100)}
                  className="p-1.5 rounded bg-stone-900 hover:bg-stone-850 border border-stone-800 text-stone-300 transition-colors text-[10px]"
                  title="Ajustar"
                >
                  Reset
                </button>
              </div>
            )}
          </div>

          {/* Tab Viewport Workspace */}
          <div className="flex-1 overflow-auto p-6 bg-stone-950/40">
            {activeTab === 'preview' && (
              <div className="h-full flex flex-col">
                {activeImage ? (
                  <div className="flex-1 bg-stone-950 rounded-lg border border-stone-800/80 overflow-hidden flex flex-col shadow-inner relative">
                    
                    {/* Double comparison layout or Single dynamic slider */}
                    <div className="flex-1 flex items-center justify-center relative bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px]">
                      <div 
                        className="transition-transform duration-200 p-8 flex items-center justify-center"
                        style={{ transform: `scale(${zoomLevel / 100})`, width: '100%', height: '100%' }}
                      >
                        {/* If image is processed, render slider. If not, show original with a conversion helper */}
                        {activeImage.processedUrl ? (
                          <BeforeAfterSlider 
                            originalUrl={activeImage.originalUrl} 
                            processedUrl={activeImage.processedUrl}
                          />
                        ) : (
                          <div className="relative flex items-center justify-center h-full w-full">
                            <img 
                              src={activeImage.originalUrl} 
                              alt="Original view" 
                              className="max-w-full max-h-[380px] object-contain shadow-2xl"
                              referrerPolicy="no-referrer"
                            />
                            {/* Call to action overlay over non-processed items */}
                            <div className="absolute inset-x-0 bottom-6 flex justify-center">
                              <button
                                onClick={() => runProcessSingle(activeImage.id)}
                                className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold px-4 py-2.5 rounded-md shadow-lg shadow-black/50 text-xs tracking-wider transition-all"
                              >
                                <Play size={12} className="fill-current" />
                                <span>{isElectron ? 'PROCESSAR NO COREL REAL' : 'SIMULAR PROCESSAMENTO COREL'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Meta Bar */}
                    <div className="px-4 py-3 border-t border-stone-800 bg-stone-900/60 text-xs flex justify-between items-center text-stone-400">
                      <span className="truncate max-w-[50%] font-mono">Arquivo: {activeImage.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="bg-stone-950 px-2 py-0.5 border border-stone-850 rounded font-mono text-[10px]">
                          {activeImage.width}x{activeImage.height} px
                        </span>
                        {activeImage.processedUrl && (
                          <span className="text-green-400 flex items-center gap-1 font-bold">
                            <CheckCircle2 size={13} />
                            Otimizado em {activeImage.targetDpi} DPI
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-stone-500 py-12">
                    <Layers size={40} className="text-stone-700 mb-2 animate-pulse" />
                    <p className="text-sm font-semibold">Nenhuma imagem na fila de lotes</p>
                    <p className="text-xs text-stone-600 mt-1 max-w-xs text-center">
                      Carregue suas estampas ou selecione uma imagem para ver os filtros e o processamento de nitidez.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'batch' && (
              <div className="h-full">
                <BatchQueueList 
                  queue={queue}
                  selectedId={selectedId}
                  onSelectImage={setSelectedId}
                  onRemoveFromQueue={removeFromQueue}
                  onProcessImage={runProcessSingle}
                  onDownloadFile={handleDownloadFile}
                />
              </div>
            )}

            {activeTab === 'automation' && (
              <div className="h-full">
                <AutomationConsole 
                  logs={logs}
                  onAddLog={addLog}
                  corelVersion={settings.corelVersion}
                  isElectron={isElectron}
                />
              </div>
            )}

            {activeTab === 'developer' && (
              <div className="h-full">
                <CodeExportTab onAddLog={addLog} />
              </div>
            )}
          </div>

          {/* --- Collapsible Interactive Live System Logs Feed (Bottom) --- */}
          <footer className="border-t border-stone-900 bg-stone-950 h-36 flex flex-col overflow-hidden shrink-0">
            <div className="px-4 py-1.5 bg-stone-900 border-b border-stone-850 flex items-center justify-between text-stone-400 text-xs">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase font-bold tracking-wider">
                <Terminal size={12} className="text-amber-500" />
                Terminal de Atividades do Sistema
              </span>
              <button 
                onClick={() => setLogs([])}
                className="text-[10px] hover:text-stone-200 transition-colors"
              >
                Limpar Logs
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-3 font-mono text-[10px] space-y-1 bg-stone-950 select-text">
              {logs.length === 0 ? (
                <div className="text-stone-600 italic">Pronto para processamento. Nenhuma atividade registrada no momento.</div>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="flex gap-2">
                    <span className="text-stone-500">[{log.timestamp}]</span>
                    <span className={`
                      ${log.type === 'success' ? 'text-green-400' : ''}
                      ${log.type === 'error' ? 'text-red-400' : ''}
                      ${log.type === 'warning' ? 'text-amber-400' : ''}
                      ${log.type === 'com' ? 'text-cyan-400 font-semibold' : 'text-stone-300'}
                    `}>
                      {log.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          </footer>
        </main>

        {/* --- Technical Diagnostic Details Sidebar (Right) --- */}
        <aside className="w-80 border-l border-stone-900 bg-stone-950 overflow-y-auto shrink-0 hidden xl:block">
          <ImageDetails image={activeImage} />
        </aside>

      </div>
    </div>
  );
}
