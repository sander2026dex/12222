export interface ProcessedImage {
  id: string;
  file: File;
  name: string;
  originalUrl: string;
  processedUrl: string | null;
  width: number;
  height: number;
  originalDpi: number;
  targetDpi: 300 | 600;
  size: number; // in bytes
  format: string;
  hasAlpha: boolean;
  noiseLevel: 'Low' | 'Medium' | 'High';
  sharpnessScore: number; // 0 - 100
  status: 'pending' | 'processing' | 'done' | 'failed';
  progress: number;
  filePath?: string;
  errorMessage?: string;
}

export interface ProcessingSettings {
  targetDpi: 300 | 600;
  upscaleMethod: 'Bicubic' | 'Lanczos' | 'Nearest';
  sharpenAmount: number; // 0 to 100
  noiseReduction: number; // 0 to 100
  edgeSmooth: boolean;
  autoContrast: boolean;
  exportFormat: 'PNG' | 'TIFF' | 'PDF' | 'SVG' | 'JPG' | 'WEBP';
  defaultSavePath: string;
  language: 'pt' | 'en';
  theme: 'dark' | 'light';
  corelVersion: 'auto' | '2025' | '2024' | '2021' | '2019';
}

export interface AppLog {
  id: string;
  timestamp: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'com';
  message: string;
}

export interface ElectronFile {
  path: string;
  language: string;
  description: string;
  content: string;
}
