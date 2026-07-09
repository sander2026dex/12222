import { CheckCircle2, AlertCircle, Sparkles, Image as ImageIcon, Eye } from 'lucide-react';
import { ProcessedImage } from '../types';

interface ImageDetailsProps {
  image: ProcessedImage | null;
}

export default function ImageDetails({ image }: ImageDetailsProps) {
  if (!image) {
    return (
      <div className="bg-stone-900 border border-stone-800 rounded-lg p-6 flex flex-col items-center justify-center text-stone-500 h-full min-h-[300px]">
        <ImageIcon size={32} className="text-stone-700 mb-2 animate-pulse" />
        <p className="text-xs font-semibold">Nenhuma Imagem Selecionada</p>
        <p className="text-[10px] text-stone-600 mt-1 text-center max-w-xs">
          Selecione um arquivo da fila ou arraste uma nova imagem para visualizar a análise técnica e o preview.
        </p>
      </div>
    );
  }

  // Calcula tamanho físico da impressão em milímetros baseados em DPI (fórmula: pixels / DPI * 25.4)
  const calculatePhysicalSize = (pixels: number, dpi: number) => {
    return Math.round((pixels / dpi) * 25.4);
  };

  const originalWidthMm = calculatePhysicalSize(image.width, image.originalDpi);
  const originalHeightMm = calculatePhysicalSize(image.height, image.originalDpi);
  const targetWidthMm = calculatePhysicalSize(image.width * (image.targetDpi / image.originalDpi), image.targetDpi);
  const targetHeightMm = calculatePhysicalSize(image.height * (image.targetDpi / image.originalDpi), image.targetDpi);

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-lg p-5 flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between border-b border-stone-850 pb-3">
        <h3 className="text-xs font-bold text-stone-300 uppercase tracking-wider flex items-center gap-2">
          <Eye size={14} className="text-amber-500" />
          Análise Técnica do Arquivo
        </h3>
        <span className="bg-stone-950 text-stone-400 border border-stone-800 text-[10px] font-mono font-semibold px-2 py-0.5 rounded">
          {image.format.toUpperCase()}
        </span>
      </div>

      {/* Primary Technical Metrics Grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Metric: Original DPI */}
        <div className="bg-stone-950 p-3 rounded-md border border-stone-850">
          <p className="text-[9px] font-bold text-stone-500 uppercase tracking-wider">DPI Original</p>
          <p className="text-lg font-mono font-bold text-stone-200 mt-1">{image.originalDpi} DPI</p>
          <span className="text-[9px] text-stone-500 font-mono">DPI embutido nos metadados</span>
        </div>

        {/* Metric: Alvo DPI */}
        <div className="bg-stone-950 p-3 rounded-md border border-stone-850">
          <p className="text-[9px] font-bold text-stone-500 uppercase tracking-wider">DPI Preparado</p>
          <p className="text-lg font-mono font-bold text-amber-500 mt-1">{image.targetDpi} DPI</p>
          <span className="text-[9px] text-amber-500/80 font-mono">Otimizado para DTF</span>
        </div>

        {/* Metric: Dimensão Pixel */}
        <div className="bg-stone-950 p-3 rounded-md border border-stone-850 col-span-2">
          <p className="text-[9px] font-bold text-stone-500 uppercase tracking-wider">Resolução Nativa</p>
          <p className="text-base font-mono font-bold text-stone-200 mt-1">{image.width} × {image.height} px</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[10px] text-stone-400 font-mono">Total de pixels: {((image.width * image.height) / 1000000).toFixed(1)}M</span>
            <span className="text-stone-600">•</span>
            <span className="text-[10px] text-stone-400 font-mono">Peso: {formatSize(image.size)}</span>
          </div>
        </div>
      </div>

      {/* Physical Printing Size Mapping */}
      <div className="bg-stone-950 p-3 rounded-md border border-stone-850">
        <p className="text-[9px] font-bold text-stone-500 uppercase tracking-wider mb-2">Dimensões Físicas de Impressão</p>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between text-stone-400 font-mono">
            <span>Tamanho a 72 DPI (Web):</span>
            <span className="text-stone-300 font-medium">
              {calculatePhysicalSize(image.width, 72)} × {calculatePhysicalSize(image.height, 72)} mm
            </span>
          </div>
          <div className="flex justify-between text-stone-400 font-mono border-b border-stone-900 pb-1.5">
            <span>Tamanho a {image.originalDpi} DPI:</span>
            <span className="text-stone-300 font-medium">{originalWidthMm} × {originalHeightMm} mm</span>
          </div>
          <div className="flex justify-between text-amber-500 font-mono font-bold pt-0.5">
            <span>Tamanho Real no Filme DTF ({image.targetDpi} DPI):</span>
            <span>{targetWidthMm} × {targetHeightMm} mm</span>
          </div>
        </div>
      </div>

      {/* Print Quality Analysis & Diagnostic */}
      <div className="bg-stone-950 p-4 rounded-md border border-stone-850 flex flex-col gap-3">
        <h4 className="text-[10px] font-bold text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles size={12} className="text-amber-500" />
          Diagnóstico de Impressão
        </h4>

        <div className="space-y-3">
          {/* Transparency / Alpha Indicator */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-400">Canal Alpha (Fundo Transparente):</span>
            {image.hasAlpha ? (
              <span className="flex items-center gap-1 text-[10px] font-bold bg-green-500/10 text-green-400 px-2 py-0.5 rounded border border-green-500/20">
                <CheckCircle2 size={12} />
                Detectado
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-bold bg-amber-500/10 text-amber-500 px-2 py-0.5 rounded border border-amber-500/20">
                <AlertCircle size={12} />
                Sem Transparência
              </span>
            )}
          </div>

          {/* Sharpness diagnostic bar */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-stone-400">Pontuação de Nitidez Nativa:</span>
              <span className={`font-mono font-bold ${
                image.sharpnessScore > 75 ? 'text-green-400' : image.sharpnessScore > 40 ? 'text-amber-400' : 'text-red-400'
              }`}>
                {image.sharpnessScore}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-stone-900 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full ${
                  image.sharpnessScore > 75 ? 'bg-green-500' : image.sharpnessScore > 40 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${image.sharpnessScore}%` }}
              ></div>
            </div>
            <p className="text-[10px] text-stone-500 font-sans mt-1">
              {image.sharpnessScore > 75 ? 'Altíssima nitidez. Pronta para gravação de chapa ou filme DTF.' : 
               image.sharpnessScore > 40 ? 'Nitidez intermediária. Recomendado aplicar filtro Unsharp Mask.' : 
               'Baixa nitidez. Aplicação de Upscale de alta resolução e filtros de bordas é mandatória.'}
            </p>
          </div>

          {/* Noise Diagnostic */}
          <div className="flex items-center justify-between text-xs pt-1 border-t border-stone-900">
            <span className="text-stone-400">Ruído / Artefato JPG:</span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
              image.noiseLevel === 'Low' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
              image.noiseLevel === 'Medium' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
              'bg-red-500/10 text-red-400 border-red-500/20'
            }`}>
              {image.noiseLevel === 'Low' && 'Baixo / Sem Artefato'}
              {image.noiseLevel === 'Medium' && 'Médio / Leves Rugas'}
              {image.noiseLevel === 'High' && 'Alto / Perigo de Granulação'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
