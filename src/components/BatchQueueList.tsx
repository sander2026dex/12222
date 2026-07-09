import { Play, X, RefreshCw, Download, Layers, CheckCircle2, Loader2, Image as ImageIcon } from 'lucide-react';
import { ProcessedImage } from '../types';

interface BatchQueueListProps {
  queue: ProcessedImage[];
  selectedId: string | null;
  onSelectImage: (id: string) => void;
  onRemoveFromQueue: (id: string) => void;
  onProcessImage: (id: string) => void;
  onDownloadFile: (id: string) => void;
}

export default function BatchQueueList({
  queue,
  selectedId,
  onSelectImage,
  onRemoveFromQueue,
  onProcessImage,
  onDownloadFile
}: BatchQueueListProps) {

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const activeProcessing = queue.filter((item) => item.status === 'processing').length;
  const completed = queue.filter((item) => item.status === 'done').length;

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-lg flex flex-col h-full overflow-hidden">
      {/* Queue Header */}
      <div className="px-4 py-3 bg-stone-950 border-b border-stone-800 flex items-center justify-between">
        <h3 className="text-xs font-bold text-stone-300 flex items-center gap-2">
          <Layers size={14} className="text-amber-500" />
          Fila de Processamento em Lote ({queue.length} Itens)
        </h3>
        
        {activeProcessing > 0 && (
          <div className="flex items-center gap-2 text-[11px] text-amber-500 font-mono animate-pulse">
            <Loader2 size={12} className="animate-spin" />
            <span>Processando ({activeProcessing} Ativo)</span>
          </div>
        )}
      </div>

      {/* Queue Body */}
      <div className="flex-1 overflow-auto divide-y divide-stone-850">
        {queue.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center text-stone-500 p-4">
            <ImageIcon size={28} className="text-stone-600 mb-2" />
            <p className="text-xs">Fila vazia</p>
            <p className="text-[10px] text-stone-600 mt-1">Arraste ou selecione imagens para começar.</p>
          </div>
        ) : (
          queue.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <div 
                key={item.id}
                onClick={() => onSelectImage(item.id)}
                className={`flex items-center justify-between p-3 transition-colors cursor-pointer text-xs ${
                  isSelected 
                    ? 'bg-amber-500/5 border-l-2 border-amber-500' 
                    : 'hover:bg-stone-850 border-l-2 border-transparent'
                }`}
              >
                {/* Thumbnail & File Details */}
                <div className="flex items-center gap-3 flex-1 min-w-0 pr-4">
                  <div className="w-10 h-10 bg-stone-950 border border-stone-800 rounded overflow-hidden flex items-center justify-center shrink-0 relative">
                    <img 
                      src={item.originalUrl} 
                      alt="Thumbnail" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    {item.hasAlpha && (
                      <span className="absolute bottom-0.5 right-0.5 bg-indigo-500 text-[8px] font-bold text-white px-0.5 rounded uppercase leading-none scale-90">
                        PNG
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-stone-200 truncate" title={item.name}>
                      {item.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-stone-500 font-mono text-[10px] mt-0.5">
                      <span className="uppercase text-amber-500 font-bold">{item.format}</span>
                      <span>•</span>
                      <span>{item.width}x{item.height} px</span>
                      <span>•</span>
                      <span>{formatSize(item.size)}</span>
                      <span>•</span>
                      <span className="bg-stone-950 px-1 py-0.5 rounded font-bold text-stone-400">
                        Alvo: {item.targetDpi} DPI
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress, Status, & Action Buttons */}
                <div className="flex items-center gap-4 shrink-0">
                  {/* Status Render */}
                  <div className="text-right flex flex-col justify-center items-end min-w-24">
                    {item.status === 'pending' && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5 bg-stone-950 px-1.5 py-0.5 rounded border border-stone-850">
                        Pendente
                      </span>
                    )}
                    {item.status === 'processing' && (
                      <div className="w-20">
                        <div className="flex justify-between text-[9px] font-mono mb-0.5">
                          <span className="text-amber-500 font-semibold">COREL</span>
                          <span className="text-stone-400">{item.progress}%</span>
                        </div>
                        <div className="w-full h-1 bg-stone-950 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-amber-500 rounded-full transition-all duration-300"
                            style={{ width: `${item.progress}%` }}
                          ></div>
                        </div>
                      </div>
                    )}
                    {item.status === 'done' && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-green-400 flex items-center gap-1 bg-green-500/10 px-1.5 py-0.5 rounded border border-green-500/20">
                        <CheckCircle2 size={10} />
                        Concluído
                      </span>
                    )}
                    {item.status === 'failed' && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-red-400 flex items-center gap-1 bg-red-500/10 px-1.5 py-0.5 rounded border border-red-500/20">
                        Falhou
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1">
                    {item.status === 'pending' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onProcessImage(item.id); }}
                        className="p-1.5 rounded bg-amber-500 text-stone-950 hover:bg-amber-600 transition-colors"
                        title="Processar arquivo"
                      >
                        <Play size={11} className="fill-current" />
                      </button>
                    )}
                    {item.status === 'done' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onDownloadFile(item.id); }}
                        className="p-1.5 rounded bg-stone-800 text-green-400 hover:bg-stone-750 transition-colors border border-stone-700/50"
                        title="Baixar arquivo processado"
                      >
                        <Download size={11} />
                      </button>
                    )}
                    {item.status === 'failed' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onProcessImage(item.id); }}
                        className="p-1.5 rounded bg-stone-800 text-amber-500 hover:bg-stone-750 transition-colors border border-stone-700/50"
                        title="Tentar novamente"
                      >
                        <RefreshCw size={11} />
                      </button>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); onRemoveFromQueue(item.id); }}
                      className="p-1.5 rounded bg-stone-800 text-stone-500 hover:bg-red-500/20 hover:text-red-400 transition-colors"
                      title="Excluir da fila"
                    >
                      <X size={11} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Queue Summary Footer */}
      {queue.length > 0 && (
        <div className="px-4 py-2.5 bg-stone-950 border-t border-stone-800 flex justify-between text-[10px] text-stone-500 font-mono">
          <span>COMPLETOS: {completed}/{queue.length}</span>
          <span>EST. RESTANTE: {activeProcessing > 0 ? `${activeProcessing * 4}s` : '0s'}</span>
        </div>
      )}
    </div>
  );
}
