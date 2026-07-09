import { useState } from 'react';
import { FolderOpen, FileCode, Check, Copy, Download, Folder, Terminal, Monitor, Sparkles } from 'lucide-react';
import { electronTemplates } from '../data/electronCodeTemplates';
import { ElectronFile } from '../types';

interface CodeExportTabProps {
  onAddLog: (type: 'info' | 'success' | 'warning' | 'error' | 'com', message: string) => void;
}

export default function CodeExportTab({ onAddLog }: CodeExportTabProps) {
  const [activeFile, setActiveFile] = useState<ElectronFile>(electronTemplates[1]); // src/main/main.js as default
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    onAddLog('success', `Código de ${activeFile.path} copiado para a área de transferência.`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (file: ElectronFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.path.includes('/') ? file.path.substring(file.path.lastIndexOf('/') + 1) : file.path;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onAddLog('success', `Download de arquivo iniciado: ${file.path}`);
  };

  const handleDownloadAll = () => {
    // Para simplificar e garantir 100% de compatibilidade sem bibliotecas ZIP pesadas,
    // nós fazemos o download individual disparado de cada arquivo estrutural.
    electronTemplates.forEach((file) => {
      setTimeout(() => {
        handleDownload(file);
      }, 150);
    });
    onAddLog('success', 'Todos os arquivos estruturais da arquitetura Electron foram baixados.');
  };

  return (
    <div className="flex flex-col lg:flex-row h-full w-full bg-stone-900 border border-stone-800 rounded-lg overflow-hidden">
      {/* File Tree Sidebar */}
      <div className="w-full lg:w-80 border-r border-stone-800 bg-stone-950/60 p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-4 px-2 py-1 bg-amber-500/10 text-amber-500 rounded border border-amber-500/20 text-xs">
            <Monitor size={14} />
            <span className="font-semibold tracking-wide uppercase">Exportação Desktop Windows</span>
          </div>
          
          <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3 px-2">
            Estrutura de Pastas do App
          </h3>
          
          <div className="space-y-1 text-sm text-stone-300">
            {/* Project Root Folder */}
            <div className="flex items-center gap-1.5 px-2 py-1 font-mono text-xs text-amber-500">
              <FolderOpen size={14} />
              <span>printready-pro-desktop /</span>
            </div>

            {/* Root Files */}
            <div className="pl-4 space-y-0.5">
              {electronTemplates.filter(f => !f.path.includes('/')).map((file) => (
                <button
                  key={file.path}
                  onClick={() => setActiveFile(file)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded font-mono text-xs text-left transition-colors ${
                    activeFile.path === file.path 
                      ? 'bg-amber-500/10 text-amber-400 font-medium border border-amber-500/30' 
                      : 'hover:bg-stone-800 text-stone-400'
                  }`}
                >
                  <FileCode size={12} className="text-stone-500" />
                  <span>{file.path}</span>
                </button>
              ))}
            </div>

            {/* Subfolder: src */}
            <div className="pl-4 mt-2">
              <div className="flex items-center gap-1.5 px-2 py-1 font-mono text-xs text-stone-500">
                <Folder size={12} />
                <span>src/</span>
              </div>
              
              {/* Nested Subfolders */}
              <div className="pl-4 space-y-1">
                {/* src/main */}
                <div>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 font-mono text-[11px] text-stone-500">
                    <Folder size={10} />
                    <span>main/</span>
                  </div>
                  <div className="pl-4 space-y-0.5">
                    {electronTemplates.filter(f => f.path.startsWith('src/main/')).map((file) => (
                      <button
                        key={file.path}
                        onClick={() => setActiveFile(file)}
                        className={`w-full flex items-center gap-2 px-2 py-1 rounded font-mono text-xs text-left transition-colors ${
                          activeFile.path === file.path 
                            ? 'bg-amber-500/10 text-amber-400 font-medium border border-amber-500/30' 
                            : 'hover:bg-stone-800 text-stone-400'
                        }`}
                      >
                        <FileCode size={12} className="text-amber-500/60" />
                        <span>{file.path.split('/').pop()}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* src/preload */}
                <div className="mt-1">
                  <div className="flex items-center gap-1.5 px-2 py-0.5 font-mono text-[11px] text-stone-500">
                    <Folder size={10} />
                    <span>preload/</span>
                  </div>
                  <div className="pl-4 space-y-0.5">
                    {electronTemplates.filter(f => f.path.startsWith('src/preload/')).map((file) => (
                      <button
                        key={file.path}
                        onClick={() => setActiveFile(file)}
                        className={`w-full flex items-center gap-2 px-2 py-1 rounded font-mono text-xs text-left transition-colors ${
                          activeFile.path === file.path 
                            ? 'bg-amber-500/10 text-amber-400 font-medium border border-amber-500/30' 
                            : 'hover:bg-stone-800 text-stone-400'
                        }`}
                      >
                        <FileCode size={12} className="text-indigo-400/60" />
                        <span>{file.path.split('/').pop()}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Global Export Button */}
        <div className="mt-6 pt-4 border-t border-stone-800">
          <button
            onClick={handleDownloadAll}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-stone-950 font-bold py-2.5 px-4 rounded-md shadow-md text-xs transition-colors"
          >
            <Download size={14} />
            <span>Baixar Estrutura (.zip)</span>
          </button>
          <p className="text-[10px] text-stone-500 text-center mt-2 font-sans">
            Gera os arquivos nativos do Node/Electron para rodar localmente com CorelDRAW no Windows.
          </p>
        </div>
      </div>

      {/* Code Editor Preview Pane */}
      <div className="flex-1 flex flex-col overflow-hidden bg-stone-950">
        {/* Editor Toolbar */}
        <div className="flex items-center justify-between px-4 py-3 bg-stone-900 border-b border-stone-800">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-stone-300 font-mono">{activeFile.path}</span>
              <span className="bg-stone-800 text-stone-400 text-[9px] font-mono px-1.5 py-0.5 rounded border border-stone-700">
                {activeFile.language.toUpperCase()}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 mt-0.5 font-sans">
              {activeFile.description}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 px-2.5 py-1.5 rounded text-xs transition-colors border border-stone-700/60"
              title="Copiar código para a área de transferência"
            >
              {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
              <span>{copied ? 'Copiado!' : 'Copiar'}</span>
            </button>
            <button
              onClick={() => handleDownload(activeFile)}
              className="flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 px-2.5 py-1.5 rounded text-xs transition-colors border border-stone-700/60"
              title="Baixar arquivo individual"
            >
              <Download size={12} />
              <span>Baixar</span>
            </button>
          </div>
        </div>

        {/* Editor Workspace */}
        <div className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-stone-300 bg-stone-950">
          <pre className="whitespace-pre overflow-x-auto select-text selection:bg-amber-500/30 selection:text-white">
            <code>{activeFile.content}</code>
          </pre>
        </div>

        {/* Node/VBA Developer Integration Guide Footer */}
        <div className="p-3 bg-stone-900/80 border-t border-stone-800 text-stone-400 flex items-center gap-3">
          <div className="p-1.5 rounded bg-amber-500/10 text-amber-500">
            <Terminal size={14} />
          </div>
          <p className="text-[11px] font-sans">
            <strong className="text-stone-300 font-medium">Nota de Integração:</strong> Este código usa o canal 
            <code className="bg-stone-950 px-1 py-0.5 mx-1 rounded text-amber-400 border border-stone-800 text-[10px]">win32ole</code> / 
            <code className="bg-stone-950 px-1 py-0.5 mx-1 rounded text-amber-400 border border-stone-800 text-[10px]">PowerShell</code> 
            para se ligar nativamente à instância COM <code className="text-stone-300">CorelDRAW.Application</code> do Windows, controlando filtros e exportações DTF.
          </p>
        </div>
      </div>
    </div>
  );
}
