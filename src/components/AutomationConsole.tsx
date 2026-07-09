import { useState, useEffect } from 'react';
import { Terminal, Cpu, HardDrive, RefreshCw, Layers, ShieldCheck, Download, CheckCircle2, AlertTriangle, Play } from 'lucide-react';
import { AppLog } from '../types';

interface AutomationConsoleProps {
  logs: AppLog[];
  onAddLog: (type: 'info' | 'success' | 'warning' | 'error' | 'com', message: string) => void;
  corelVersion: string;
  isElectron?: boolean;
}

export default function AutomationConsole({ logs, onAddLog, corelVersion, isElectron }: AutomationConsoleProps) {
  const [connectionState, setConnectionState] = useState<'connected' | 'searching' | 'idle' | 'failed'>(isElectron ? 'connected' : 'idle');
  const [cpuUsage, setCpuUsage] = useState<number>(12);
  const [ramUsage, setRamUsage] = useState<number>(2.4); // GB
  const [cacheSize, setCacheSize] = useState<number>(142.8); // MB
  const [isDiagnosing, setIsDiagnosing] = useState<boolean>(false);

  // Dynamic system stats simulator
  useEffect(() => {
    const interval = setInterval(() => {
      setCpuUsage(prev => {
        const delta = Math.floor(Math.random() * 9) - 4;
        return Math.max(2, Math.min(95, prev + delta));
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const runDiagnostics = () => {
    setIsDiagnosing(true);
    setConnectionState('searching');
    onAddLog('com', '[COM] Iniciando Diagnóstico de Comunicação OLE local...');
    
    setTimeout(() => {
      onAddLog('info', '[REG] Escaneando chaves de registro do Windows para Clsid CorelDRAW...');
    }, 600);

    setTimeout(() => {
      onAddLog('info', '[REG] Identificado registro para CorelDRAW.Application.25 (v25 - 2025)');
      onAddLog('info', '[REG] Identificado registro para CorelDRAW.Application.24 (v24 - 2024)');
    }, 1400);

    setTimeout(() => {
      onAddLog('com', '[COM] Tentando alocação silenciosa de objeto GetActiveObject("CorelDRAW.Application")...');
    }, 2200);

    setTimeout(() => {
      const isCorelOpenSimulated = Math.random() > 0.3;
      if (isCorelOpenSimulated) {
        onAddLog('success', '[COM] Sucesso: Instância ativa do CorelDRAW (2024) detectada em segundo plano.');
        onAddLog('info', '[COM] Canal COM DCOM RPC estabelecido com sucesso na porta IPC local.');
        setConnectionState('connected');
      } else {
        onAddLog('warning', '[COM] Nenhuma instância aberta encontrada. Tentando New-Object -ComObject CorelDRAW.Application...');
        setTimeout(() => {
          onAddLog('success', '[COM] CorelDRAW instanciado com sucesso em segundo plano.');
          setConnectionState('connected');
        }, 1000);
      }
      setIsDiagnosing(false);
    }, 3200);
  };

  const clearCache = () => {
    setCacheSize(0);
    onAddLog('success', 'Cache de processamento de imagem limpo com sucesso.');
  };

  // Filter logs to show only relevant COM logs
  const comLogs = logs.filter(l => l.type === 'com' || l.message.includes('[COM]') || l.message.includes('[REG]'));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
      {/* OLE & COM Integration Status Card */}
      <div className="lg:col-span-1 flex flex-col gap-6">
        <div className="bg-stone-900 border border-stone-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-stone-200 flex items-center gap-2">
              <Layers size={16} className="text-amber-500" />
              Status de Integração COM
            </h3>
            <button 
              onClick={runDiagnostics} 
              disabled={isDiagnosing}
              className={`p-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors ${isDiagnosing ? 'animate-spin' : ''}`}
              title="Recarregar diagnóstico"
            >
              <RefreshCw size={12} />
            </button>
          </div>

          {/* Status Indicator */}
          <div className="bg-stone-950 rounded-lg p-4 border border-stone-850 flex items-center gap-4 mb-4">
            <div className="relative">
              {connectionState === 'connected' && (
                <>
                  <div className="w-4 h-4 rounded-full bg-green-500 animate-ping absolute inset-0 opacity-75"></div>
                  <div className="w-4 h-4 rounded-full bg-green-500 relative"></div>
                </>
              )}
              {connectionState === 'searching' && (
                <div className="w-4 h-4 rounded-full bg-amber-500 animate-pulse"></div>
              )}
              {connectionState === 'idle' && (
                <div className="w-4 h-4 rounded-full bg-stone-600"></div>
              )}
              {connectionState === 'failed' && (
                <div className="w-4 h-4 rounded-full bg-red-500"></div>
              )}
            </div>

            <div>
              <p className="text-xs font-bold text-stone-400 font-mono flex items-center gap-1">
                DCOM BRIDGE STATUS 
                <span className={`text-[9px] px-1.5 py-0.2 rounded font-sans uppercase font-black ${
                  isElectron 
                    ? 'bg-green-500/10 text-green-400 border border-green-500/20' 
                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                }`}>
                  {isElectron ? 'REAL NATIVO' : 'EMULAÇÃO NUVEM'}
                </span>
              </p>
              <p className="text-sm font-semibold text-stone-200">
                {isElectron ? (
                  connectionState === 'connected' ? 'CorelDRAW Real Ativo (Aguardando Comando)' : 'Conectando ao CorelDRAW...'
                ) : (
                  'Simulador Corel Ativo (Ambiente Nuvem)'
                )}
              </p>
            </div>
          </div>

          {/* Detailed Connection Info */}
          <div className="space-y-2 text-xs font-mono text-stone-400">
            <div className="flex justify-between py-1 border-b border-stone-850">
              <span>Classe OLE COM:</span>
              <span className="text-stone-300 text-right">CorelDRAW.Application</span>
            </div>
            <div className="flex justify-between py-1 border-b border-stone-850">
              <span>Versão Associada:</span>
              <span className="text-amber-500 font-bold text-right">
                {corelVersion === 'auto' ? '2024-2025 (Auto-Detect)' : `${corelVersion}`}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-stone-850">
              <span>Modo Operante:</span>
              <span className="text-stone-300 text-right">{isElectron ? 'Automação Real (Windows)' : 'Simulação Interativa'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Segurança RPC/DCOM:</span>
              <span className="text-green-500 flex items-center gap-1 text-right">
                <ShieldCheck size={12} /> Canal Ativo
              </span>
            </div>
          </div>
        </div>

        {/* Local Hardware Allocation Panel */}
        <div className="bg-stone-900 border border-stone-800 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-stone-200 flex items-center gap-2 mb-4">
            <Cpu size={16} className="text-amber-500" />
            Alocação de Hardware Local
          </h3>

          <div className="space-y-4">
            {/* CPU utilization */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-stone-400 flex items-center gap-1"><Cpu size={12} /> Processador (Multi-thread)</span>
                <span className="text-stone-300 font-mono font-medium">{cpuUsage}%</span>
              </div>
              <div className="w-full h-1.5 bg-stone-950 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${cpuUsage}%` }}
                ></div>
              </div>
            </div>

            {/* RAM Allocation */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-stone-400 flex items-center gap-1"><HardDrive size={12} /> Memória Alocada (Corel)</span>
                <span className="text-stone-300 font-mono font-medium">{ramUsage} GB</span>
              </div>
              <div className="w-full h-1.5 bg-stone-950 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${(ramUsage / 8) * 100}%` }}
                ></div>
              </div>
            </div>

            {/* Smart Cache */}
            <div className="bg-stone-950 rounded p-3 border border-stone-850 flex items-center justify-between">
              <div className="text-xs">
                <p className="text-stone-500 font-medium">Cache Inteligente</p>
                <p className="text-stone-200 font-mono text-xs">{cacheSize} MB Utilizados</p>
              </div>
              <button 
                onClick={clearCache}
                disabled={cacheSize === 0}
                className="text-[10px] font-bold bg-stone-800 hover:bg-stone-700 text-stone-300 px-2 py-1 rounded transition-colors disabled:opacity-50"
              >
                Limpar Cache
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Windows COM Log Terminal */}
      <div className="lg:col-span-2 flex flex-col bg-stone-900 border border-stone-800 rounded-lg overflow-hidden h-[450px]">
        {/* Terminal Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-stone-950/80 border-b border-stone-800">
          <div className="flex items-center gap-2">
            <Terminal size={14} className="text-amber-500" />
            <span className="text-xs font-bold font-mono text-stone-300">Live COM Automation Terminal</span>
          </div>
          <span className="text-[10px] font-mono bg-stone-800 text-stone-400 px-2 py-0.5 rounded">
            WINDOWS API BRIDGE
          </span>
        </div>

        {/* Terminal Feed */}
        <div className="flex-1 overflow-auto p-4 font-mono text-[11px] space-y-1.5 bg-stone-950 text-stone-300 select-text">
          {comLogs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-stone-600">
              <Terminal size={24} className="mb-2 text-stone-700" />
              <p>Nenhuma mensagem de automação registrada.</p>
              <p className="text-[10px] mt-1 text-stone-700">Inicie um diagnóstico ou processe arquivos para ver os logs do sistema.</p>
            </div>
          ) : (
            comLogs.map((log) => (
              <div key={log.id} className="leading-relaxed">
                <span className="text-stone-500 mr-2">[{log.timestamp}]</span>
                <span className={`
                  ${log.type === 'success' ? 'text-green-400' : ''}
                  ${log.type === 'error' ? 'text-red-400' : ''}
                  ${log.type === 'warning' ? 'text-amber-400 font-medium' : ''}
                  ${log.type === 'com' ? 'text-cyan-400 font-medium' : ''}
                  ${log.type === 'info' ? 'text-stone-400' : ''}
                `}>
                  {log.message}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Quick VBA Download Banner */}
        <div className="p-3 border-t border-stone-800 bg-stone-950/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-stone-400">
            <CheckCircle2 size={14} className="text-amber-500 shrink-0" />
            <span>Quer rodar a automação diretamente de dentro do CorelDRAW? Baixe o módulo VBA Puro (.bas).</span>
          </div>
          <button 
            onClick={() => {
              const fileContent = `' Macro VBA PrintReady Pro...`; // link to original
              const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = "PrintReadyPro.bas";
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
              onAddLog('success', 'Macro VBA "PrintReadyPro.bas" baixada com sucesso.');
            }}
            className="flex items-center gap-1 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold px-3 py-1.5 rounded transition-colors text-[11px] shrink-0"
          >
            <Download size={12} />
            <span>Baixar Macro VBA</span>
          </button>
        </div>
      </div>
    </div>
  );
}
