/**
 * Utilitários de Processamento de Imagem Client-side em Canvas.
 * Implementa filtros avançados de pixel para emulação do PrintReady Pro no navegador.
 */

// Detecta se a imagem possui canal Alpha (transparência)
export function detectAlphaChannel(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  
  // Amostra pixels em lote para melhor performance em imagens gigantes
  const width = canvas.width;
  const height = canvas.height;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  
  // Passo de amostragem de 5 pixels para otimizar velocidade
  for (let i = 3; i < data.length; i += 4 * 5) {
    if (data[i] < 254) {
      return true; // Transparência detectada
    }
  }
  return false;
}

// Calcula um score real de nitidez/bordas (Variância de Laplacian simples)
export function calculateSharpnessScore(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d');
  if (!ctx) return 50;
  
  const width = canvas.width;
  const height = canvas.height;
  const sampleWidth = Math.min(400, width);
  const sampleHeight = Math.min(400, height);
  
  // Extrai uma área de amostragem do centro
  const startX = Math.floor((width - sampleWidth) / 2);
  const startY = Math.floor((height - sampleHeight) / 2);
  const imageData = ctx.getImageData(startX, startY, sampleWidth, sampleHeight);
  const data = imageData.data;
  
  let totalDifference = 0;
  let sampleCount = 0;
  
  // Compara pixels vizinhos horizontalmente e verticalmente (Cálculo de gradiente simples)
  for (let y = 1; y < sampleHeight - 1; y += 4) {
    for (let x = 1; x < sampleWidth - 1; x += 4) {
      const idx = (y * sampleWidth + x) * 4;
      const rightIdx = (y * sampleWidth + (x + 1)) * 4;
      const bottomIdx = ((y + 1) * sampleWidth + x) * 4;
      
      // Luminância simples
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      const lumRight = 0.299 * data[rightIdx] + 0.587 * data[rightIdx + 1] + 0.114 * data[rightIdx + 2];
      const lumBottom = 0.299 * data[bottomIdx] + 0.587 * data[bottomIdx + 1] + 0.114 * data[bottomIdx + 2];
      
      const val = Math.abs(lum - lumRight) + Math.abs(lum - lumBottom);
      totalDifference += val;
      sampleCount++;
    }
  }
  
  const avgDiff = sampleCount > 0 ? totalDifference / sampleCount : 0;
  // Normaliza o score de nitidez entre 15 e 98
  return Math.min(98, Math.max(15, Math.round(avgDiff * 4.5)));
}

// Aplica uma matriz de convolução (3x3) na imagem para filtros
export function applyConvolution(
  canvas: HTMLCanvasElement, 
  kernel: number[], 
  factor: number = 1.0, 
  offset: number = 0.0
): HTMLCanvasElement {
  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = canvas.width;
  resultCanvas.height = canvas.height;
  
  const ctx = canvas.getContext('2d');
  const resCtx = resultCanvas.getContext('2d');
  if (!ctx || !resCtx) return canvas;
  
  const w = canvas.width;
  const h = canvas.height;
  
  const srcData = ctx.getImageData(0, 0, w, h);
  const dstData = resCtx.createImageData(w, h);
  
  const src = srcData.data;
  const dst = dstData.data;
  
  // Tamanho do kernel é 3x3
  const side = Math.round(Math.sqrt(kernel.length));
  const halfSide = Math.floor(side / 2);
  
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dstIdx = (y * w + x) * 4;
      
      let r = 0, g = 0, b = 0;
      
      // Varre o kernel 3x3
      for (let ky = 0; ky < side; ky++) {
        for (let kx = 0; kx < side; kx++) {
          const px = Math.min(w - 1, Math.max(0, x + kx - halfSide));
          const py = Math.min(h - 1, Math.max(0, y + ky - halfSide));
          
          const srcIdx = (py * w + px) * 4;
          const kVal = kernel[ky * side + kx];
          
          r += src[srcIdx] * kVal;
          g += src[srcIdx + 1] * kVal;
          b += src[srcIdx + 2] * kVal;
        }
      }
      
      // Atribui com limites e preserva canal Alpha original
      dst[dstIdx] = Math.min(255, Math.max(0, r * factor + offset));
      dst[dstIdx + 1] = Math.min(255, Math.max(0, g * factor + offset));
      dst[dstIdx + 2] = Math.min(255, Math.max(0, b * factor + offset));
      dst[dstIdx + 3] = src[dstIdx + 3]; // Mantém canal de transparência intocado
    }
  }
  
  resCtx.putImageData(dstData, 0, 0);
  return resultCanvas;
}

// Filtro de Nitidez (Sharpen) com intensidade variável
export function sharpenFilter(canvas: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  if (amount <= 0) return canvas;
  
  // Converte a quantidade de 0-100 em uma proporção aceitável para o kernel
  const normAmount = amount / 100;
  
  // Matriz de nitidez ajustável baseada no amount
  // Um sharpen padrão de matriz: [0, -1, 0, -1, 5, -1, 0, -1, 0]
  // Nós atenuamos os coeficientes negativos baseado no amount
  const k = -normAmount;
  const center = 1 + (4 * normAmount);
  
  const kernel = [
    0, k, 0,
    k, center, k,
    0, k, 0
  ];
  
  return applyConvolution(canvas, kernel);
}

// Filtro Unsharp Mask (Emula o CorelDRAW PhotoPaint)
// Faz uma cópia borrada, compara com a original e amplifica as diferenças de contraste de borda
export function unsharpMaskFilter(canvas: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  if (amount <= 0) return canvas;
  
  // Primeiro criamos uma cópia levemente borrada (Filtro Gaussiano simples de 3x3)
  const blurKernel = [
    1/16, 2/16, 1/16,
    2/16, 4/16, 2/16,
    1/16, 2/16, 1/16
  ];
  
  const blurred = applyConvolution(canvas, blurKernel);
  
  // Agora subtraímos a borrada da original e aplicamos o fator de intensidade (Amount)
  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = canvas.width;
  resultCanvas.height = canvas.height;
  
  const ctx = canvas.getContext('2d');
  const blurCtx = blurred.getContext('2d');
  const resCtx = resultCanvas.getContext('2d');
  if (!ctx || !blurCtx || !resCtx) return canvas;
  
  const origData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const blurData = blurCtx.getImageData(0, 0, canvas.width, canvas.height);
  const dstData = resCtx.createImageData(canvas.width, canvas.height);
  
  const orig = origData.data;
  const blur = blurData.data;
  const dst = dstData.data;
  const factor = amount / 50; // Intensidade balanceada para DTF
  
  for (let i = 0; i < orig.length; i += 4) {
    // Para cada canal de cor (R, G, B)
    for (let c = 0; c < 3; c++) {
      const diff = orig[i + c] - blur[i + c];
      dst[i + c] = Math.min(255, Math.max(0, orig[i + c] + diff * factor));
    }
    dst[i + 3] = orig[i + 3]; // Preserva canal alpha
  }
  
  resCtx.putImageData(dstData, 0, 0);
  return resultCanvas;
}

// Redução de Ruído Inteligente (Bilateral / Median approximation)
// Suaviza pixels individuais mantendo as bordas de alto contraste intactas
export function noiseReductionFilter(canvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  if (strength <= 0) return canvas;
  
  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = canvas.width;
  resultCanvas.height = canvas.height;
  
  const ctx = canvas.getContext('2d');
  const resCtx = resultCanvas.getContext('2d');
  if (!ctx || !resCtx) return canvas;
  
  const w = canvas.width;
  const h = canvas.height;
  
  const srcData = ctx.getImageData(0, 0, w, h);
  const dstData = resCtx.createImageData(w, h);
  
  const src = srcData.data;
  const dst = dstData.data;
  
  // Intensidade rege o limite de similaridade de cor para borrar
  // Força maior significa suavizar mesmo bordas de maior diferença cromática
  const colorThreshold = 10 + (strength * 0.8);
  
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      
      let sumR = 0, sumG = 0, sumB = 0;
      let count = 0;
      
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];
      
      // Amostra vizinhança 3x3
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const px = Math.min(w - 1, Math.max(0, x + kx));
          const py = Math.min(h - 1, Math.max(0, y + ky));
          const nIdx = (py * w + px) * 4;
          
          const nr = src[nIdx];
          const ng = src[nIdx + 1];
          const nb = src[nIdx + 2];
          
          // Calcula diferença de cor
          const colorDiff = Math.abs(r - nr) + Math.abs(g - ng) + Math.abs(b - nb);
          
          // Se o pixel vizinho for similar na cor, acumulamos para borrar (Reduzir ruído/JPG)
          // Se for muito diferente, ignoramos para preservar a borda e nitidez
          if (colorDiff < colorThreshold) {
            sumR += nr;
            sumG += ng;
            sumB += nb;
            count++;
          }
        }
      }
      
      dst[idx] = Math.min(255, Math.max(0, count > 0 ? sumR / count : r));
      dst[idx + 1] = Math.min(255, Math.max(0, count > 0 ? sumG / count : g));
      dst[idx + 2] = Math.min(255, Math.max(0, count > 0 ? sumB / count : b));
      dst[idx + 3] = src[idx + 3]; // Preserva transparência
    }
  }
  
  resCtx.putImageData(dstData, 0, 0);
  return resultCanvas;
}

// Redimensionamento de Imagem (Upscaling) com filtros
export function upscaleImage(
  canvas: HTMLCanvasElement, 
  targetWidth: number, 
  targetHeight: number,
  method: 'Bicubic' | 'Lanczos' | 'Nearest'
): HTMLCanvasElement {
  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = targetWidth;
  resultCanvas.height = targetHeight;
  
  const resCtx = resultCanvas.getContext('2d');
  if (!resCtx) return canvas;
  
  if (method === 'Nearest') {
    // Nearest-neighbor (estilo pixel art / bruto)
    resCtx.imageSmoothingEnabled = false;
    resCtx.drawImage(canvas, 0, 0, targetWidth, targetHeight);
  } else {
    // Bicubic / Lanczos emulação nativa no navegador via amostragem de alta qualidade
    resCtx.imageSmoothingEnabled = true;
    resCtx.imageSmoothingQuality = 'high';
    resCtx.drawImage(canvas, 0, 0, targetWidth, targetHeight);
    
    // Se for Lanczos, aplicamos uma convolução de ajuste leve de anti-alias nas diagonais
    if (method === 'Lanczos') {
      const lanczosSharpen = [
        -1/25, -1/25, -1/25,
        -1/25, 29/25, -1/25,
        -1/25, -1/25, -1/25
      ];
      return applyConvolution(resultCanvas, lanczosSharpen);
    }
  }
  
  return resultCanvas;
}

// Filtro de Correção de Contraste Automático
export function autoContrastFilter(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = canvas.width;
  resultCanvas.height = canvas.height;
  
  const ctx = canvas.getContext('2d');
  const resCtx = resultCanvas.getContext('2d');
  if (!ctx || !resCtx) return canvas;
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  // Encontra os valores mínimos e máximos de luminância
  let minLum = 255;
  let maxLum = 0;
  
  // Amostra pixels para encontrar limites de histograma
  for (let i = 0; i < data.length; i += 4 * 10) {
    if (data[i + 3] > 10) { // Ignora pixels muito transparentes
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }
  }
  
  // Se houver contraste aceitável, mapeia novamente de 0 a 255
  if (maxLum - minLum > 10) {
    const dstData = resCtx.createImageData(canvas.width, canvas.height);
    const dst = dstData.data;
    
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        // Alongamento do histograma para cada canal de cor
        const val = data[i + c];
        const normalized = ((val - minLum) / (maxLum - minLum)) * 255;
        dst[i + c] = Math.min(255, Math.max(0, normalized));
      }
      dst[i + 3] = data[i + 3]; // Preserva transparência
    }
    resCtx.putImageData(dstData, 0, 0);
    return resultCanvas;
  }
  
  return canvas;
}
