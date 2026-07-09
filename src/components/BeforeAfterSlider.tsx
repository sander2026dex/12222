import { useState, useRef, useEffect, MouseEvent, TouchEvent } from 'react';
import { Eye, ArrowLeftRight } from 'lucide-react';

interface BeforeAfterSliderProps {
  originalUrl: string;
  processedUrl: string;
  originalLabel?: string;
  processedLabel?: string;
}

export default function BeforeAfterSlider({
  originalUrl,
  processedUrl,
  originalLabel = 'Original',
  processedLabel = 'PrintReady Pro (Preview)'
}: BeforeAfterSliderProps) {
  const [sliderPosition, setSliderPosition] = useState<number>(50); // percentage (0 to 100)
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const position = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(position);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    handleMove(e.clientX);
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!isDragging) return;
    if (e.touches[0]) {
      handleMove(e.touches[0].clientX);
    }
  };

  const handleMouseDown = () => setIsDragging(true);
  const handleTouchStart = () => setIsDragging(true);

  useEffect(() => {
    const handleMouseUp = () => setIsDragging(false);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchend', handleMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, []);

  return (
    <div className="flex flex-col h-full w-full">
      {/* Visual Labels Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-stone-800 bg-stone-900/50 text-xs text-stone-400">
        <span className="flex items-center gap-1.5 font-medium">
          <Eye size={14} className="text-amber-500" />
          Arraste o slider para comparar o antes e depois da otimização
        </span>
        <span className="bg-stone-800 px-2 py-0.5 rounded text-amber-500 font-mono text-[10px]">
          INTERATIVO
        </span>
      </div>

      {/* Main Interactive Stage */}
      <div 
        id="before-after-container"
        ref={containerRef}
        className="relative flex-1 w-full bg-stone-950 overflow-hidden select-none cursor-ew-resize"
        onMouseMove={handleMouseMove}
        onTouchMove={handleTouchMove}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
      >
        {/* Original (Before) Image - Underneath */}
        <div className="absolute inset-0 w-full h-full flex items-center justify-center p-4">
          <img 
            id="before-image"
            src={originalUrl} 
            alt="Original" 
            className="max-w-full max-h-full object-contain pointer-events-none"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Labels positioned inside */}
        <span className="absolute bottom-4 left-4 z-20 bg-stone-900/90 text-stone-400 font-mono text-[10px] uppercase tracking-wider px-2 py-1 rounded border border-stone-800/80">
          {originalLabel}
        </span>
        <span className="absolute bottom-4 right-4 z-20 bg-amber-500/90 text-stone-950 font-bold font-mono text-[10px] uppercase tracking-wider px-2 py-1 rounded shadow-lg shadow-black/40">
          {processedLabel}
        </span>

        {/* Processed (After) Image - Clipped Mask on top */}
        <div 
          className="absolute inset-0 h-full overflow-hidden flex items-center p-4"
          style={{ width: `${sliderPosition}%`, borderRight: '1px solid rgba(245, 158, 11, 0.5)' }}
        >
          {/* We must lock the width of this inner container to prevent the image from scaling as we slide */}
          <div 
            className="absolute inset-0 h-full flex items-center justify-center p-4"
            style={{ width: containerRef.current?.getBoundingClientRect().width || '100vw' }}
          >
            <img 
              id="after-image"
              src={processedUrl} 
              alt="Processed" 
              className="max-w-full max-h-full object-contain pointer-events-none"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* Draggable Slider Splitter Control */}
        <div 
          id="slider-control"
          className="absolute top-0 bottom-0 z-30 w-1 bg-amber-500 cursor-ew-resize flex items-center justify-center"
          style={{ left: `${sliderPosition}%` }}
        >
          <div className="w-8 h-8 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shadow-xl border border-amber-400/50 hover:scale-110 active:scale-95 transition-transform duration-100 select-none">
            <ArrowLeftRight size={14} className="font-bold" />
          </div>
        </div>
      </div>
    </div>
  );
}
