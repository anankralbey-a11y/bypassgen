import React, { useState, useEffect, useRef } from 'react';
import { Upload, Cpu, Globe, Shield, AlertTriangle, Code, Terminal as TerminalIcon, FileCode, Binary, Search, Lock, Crosshair, List, Timer } from 'lucide-react';
import { analyzeLibWithGemini } from './geminiService';
import { parseElfHeader, deepAnalyzeBinary } from './elfAnalysis';
import { AnalysisLog, Architecture, GameVersion, BypassResult } from './types';
import Terminal from './components/Terminal';

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [apiKey] = useState<string>(process.env.API_KEY || '');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [version, setVersion] = useState<GameVersion>(GameVersion.GLOBAL);
  const [arch, setArch] = useState<Architecture>(Architecture.BIT_64);
  const [userRequest, setUserRequest] = useState<string>('');
  const [lineCount, setLineCount] = useState<number>(5); // Default 5 lines
  const [logs, setLogs] = useState<AnalysisLog[]>([]);
  const [result, setResult] = useState<BypassResult | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  const addLog = (message: string, type: AnalysisLog['type'] = 'info') => {
    const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
    setLogs(prev => [...prev, { timestamp, message, type }]);
  };

  useEffect(() => {
    if (isAnalyzing) {
      startTimeRef.current = Date.now();
      setElapsedTime(0);
      timerRef.current = setInterval(() => {
        setElapsedTime((Date.now() - startTimeRef.current) / 1000);
      }, 100);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isAnalyzing]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setResult(null);
      setLogs([]);
      addLog(`Mounting file: ${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(2)} MB)`, 'info');
    }
  };

  const startAnalysis = async () => {
    if (!file) {
      addLog('Error: No file selected', 'error');
      return;
    }

    if (!apiKey && !process.env.API_KEY) {
       const hasKey = await window.aistudio?.hasSelectedApiKey();
       if(!hasKey) {
         try {
            await window.aistudio.openSelectKey();
         } catch(e) {
             addLog('API Key missing.', 'error');
             return;
         }
       }
    }

    setIsAnalyzing(true);
    setResult(null);
    setLogs([]);
    
    try {
      addLog(`Initiating Deep Scan for ${version} (${arch})...`, 'process');
      addLog(`Targeting ${lineCount} distinct logic vectors for optimization...`, 'process');

      if (userRequest) {
        addLog(`Objective: "${userRequest}" - Calibrating heuristic filters...`, 'info');
      }
      
      // 1. Parse Header
      addLog('Parsing ELF Header...', 'process');
      const elfInfo = await parseElfHeader(file);
      
      if (!elfInfo.isValid) {
        throw new Error("Not a valid ELF binary.");
      }
      
      addLog(`Header Valid. Entry: ${elfInfo.entryPoint}, Machine: ${elfInfo.machine}`, 'success');
      
      if (elfInfo.machine === 'ARM64' && arch !== Architecture.BIT_64) {
        addLog('Architecture mismatch detected! Switching to 64-bit context.', 'warning');
        setArch(Architecture.BIT_64);
      }

      // 2. Deep Analysis (Reads binary and extracts opcodes)
      addLog('Starting Binary Decomposition...', 'process');
      
      const scanResult = await deepAnalyzeBinary(file, userRequest, (msg) => {
        addLog(msg, 'process');
      });

      addLog(`Entropy Level: ${scanResult.entropy.toFixed(3)}`, scanResult.isEncrypted ? 'warning' : 'info');
      
      if (scanResult.interestingOffsets.length > 0) {
        addLog(`Extracted ${scanResult.interestingOffsets.length} potential ARM64 subroutines.`, 'success');
        addLog(`Sample Opcode: ${scanResult.interestingOffsets[0].rawHex}...`, 'info');
        
        // VISUAL CONFIRMATION OF SMART SCATTER
        addLog('Smart Scatter Mode Active: Prioritizing XREFs with 16KB Distance Enforcement...', 'process');
        
      } else {
        addLog('No standard function prologues found. Binary might be heavily obfuscated.', 'warning');
      }

      // 3. AI Interpretation
      addLog('Transmitting Opcode Snippets to AI Core for behavioral analysis...', 'process');
      
      const aiResult = await analyzeLibWithGemini(
        file, 
        version, 
        arch, 
        elfInfo,
        scanResult,
        userRequest,
        apiKey || process.env.API_KEY || '',
        lineCount
      );
      
      setResult(aiResult);
      
      // Calculate final time based on start ref
      const finalTime = ((Date.now() - startTimeRef.current) / 1000).toFixed(1);
      addLog(`Analysis complete in ${finalTime}s. Optimization patches generated.`, 'success');

    } catch (error: any) {
      addLog(`Analysis Terminated: ${error.message}`, 'error');
      console.error(error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-gray-200 p-4 md:p-8 flex flex-col items-center font-mono">
      
      {/* Header */}
      <header className="w-full max-w-5xl mb-8 flex justify-between items-center border-b border-green-900/50 pb-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="absolute inset-0 bg-hacker-green blur-md opacity-20"></div>
            <div className="relative p-2 bg-black border border-green-500/50 rounded">
              <Cpu className="text-hacker-green w-8 h-8" />
            </div>
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white tracking-wider flex items-center gap-2">
              LIBBUSTER <span className="text-xs bg-hacker-green text-black px-1 rounded font-bold">PRO</span>
            </h1>
            <p className="text-xs text-green-500/70 tracking-[0.2em]">DEEP BINARY DISASSEMBLY & PATCHER</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-2 px-3 py-1 bg-green-900/10 border border-green-500/20 rounded-full">
              <Shield className="w-3 h-3 text-green-500" />
              <span className="text-[10px] text-green-500 font-bold">SECURE ENVIRONMENT</span>
            </div>
            <span className="text-[10px] text-gray-600">v2.1.3-stable</span>
        </div>
      </header>

      <main className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Config Panel */}
        <div className="lg:col-span-4 space-y-6">
          
          <div className="bg-[#0a0a0a] border border-gray-800 rounded-lg overflow-hidden">
             <div className="bg-gray-900/50 p-3 border-b border-gray-800 flex items-center gap-2">
                <Binary className="w-4 h-4 text-green-400" />
                <h2 className="text-xs font-bold text-gray-300">TARGET ACQUISITION</h2>
             </div>
             
             <div className="p-6">
                <div className="relative group">
                  <input 
                    type="file" 
                    onChange={handleFileChange}
                    accept=".so"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                  />
                  <div className={`
                    border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center text-center transition-all duration-300
                    ${file ? 'border-hacker-green/50 bg-green-900/10' : 'border-gray-700 bg-black hover:border-gray-500'}
                  `}>
                    <FileCode className={`w-10 h-10 mb-3 transition-colors ${file ? 'text-hacker-green' : 'text-gray-600'}`} />
                    <span className="text-xs font-bold text-gray-300">{file ? file.name : "DROP .SO FILE HERE"}</span>
                    <span className="text-[10px] text-gray-600 mt-1">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "libanogs.so / libue4.so"}</span>
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  <div>
                    <label className="text-[10px] text-gray-500 uppercase font-bold mb-2 block">Game Server</label>
                    <div className="grid grid-cols-2 gap-2">
                       {Object.values(GameVersion).map(v => (
                         <button
                           key={v}
                           onClick={() => setVersion(v as GameVersion)}
                           className={`py-2 px-3 text-[10px] uppercase border rounded transition-all
                             ${version === v ? 'border-hacker-green text-hacker-green bg-green-900/10' : 'border-gray-800 text-gray-500 hover:border-gray-600'}
                           `}
                         >
                           {v}
                         </button>
                       ))}
                    </div>
                  </div>

                  <div>
                     <label className="text-[10px] text-gray-500 uppercase font-bold mb-2 block">Architecture</label>
                     <div className="flex bg-black border border-gray-800 rounded p-1">
                        <button 
                          onClick={() => setArch(Architecture.BIT_64)}
                          className={`flex-1 py-1 text-[10px] rounded transition-colors ${arch === Architecture.BIT_64 ? 'bg-gray-800 text-white' : 'text-gray-600'}`}
                        >
                          ARM64-v8a
                        </button>
                        <button 
                          onClick={() => setArch(Architecture.BIT_32)}
                          className={`flex-1 py-1 text-[10px] rounded transition-colors ${arch === Architecture.BIT_32 ? 'bg-gray-800 text-white' : 'text-gray-600'}`}
                        >
                          ARM-v7
                        </button>
                     </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-gray-500 uppercase font-bold mb-2 flex items-center gap-1">
                      <List className="w-3 h-3 text-blue-400" />
                      Patch Lines (Satır Sayısı)
                    </label>
                    <div className="flex items-center gap-2 bg-black border border-gray-800 rounded p-2">
                        <input 
                            type="number" 
                            min="1" 
                            max="50" 
                            value={lineCount}
                            onChange={(e) => setLineCount(Math.min(50, Math.max(1, parseInt(e.target.value) || 1)))}
                            className="bg-transparent text-hacker-green font-mono text-sm w-full outline-none"
                        />
                        <span className="text-[10px] text-gray-600">LINES</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-gray-500 uppercase font-bold mb-2 flex items-center gap-1">
                      <Crosshair className="w-3 h-3 text-red-500" />
                      Custom Objective (Optional)
                    </label>
                    <textarea 
                      value={userRequest}
                      onChange={(e) => setUserRequest(e.target.value)}
                      placeholder="e.g., Prevent 1-day ban, Bypass everything, Fix lag..."
                      className="w-full bg-black border border-gray-800 rounded p-2 text-xs text-gray-300 focus:border-hacker-green focus:outline-none transition-colors h-20 resize-none"
                    />
                  </div>
                </div>
             </div>

             <div className="p-4 border-t border-gray-800 bg-gray-900/30">
                <button 
                  onClick={startAnalysis}
                  disabled={!file || isAnalyzing}
                  className={`w-full py-3 text-xs font-bold uppercase tracking-widest relative overflow-hidden group
                    ${!file || isAnalyzing 
                      ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
                      : 'bg-hacker-green text-black shadow-[0_0_20px_rgba(0,255,65,0.3)] hover:shadow-[0_0_30px_rgba(0,255,65,0.5)]'
                    }
                  `}
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    {isAnalyzing ? (
                        <>Processing <span className="animate-pulse">...</span> <span className="text-[10px] text-green-300 ml-1">({elapsedTime.toFixed(1)}s)</span></>
                    ) : (
                        <>Start Deep Analysis</>
                    )}
                  </span>
                </button>
             </div>
          </div>
        </div>

        {/* Right Output Panel */}
        <div className="lg:col-span-8 space-y-6 flex flex-col h-full">
          
          <Terminal logs={logs} />

          {/* Analysis Result Card */}
          {result && (
            <div className="bg-[#0a0a0a] border border-hacker-green rounded-lg relative overflow-hidden animate-in fade-in slide-in-from-bottom-8 duration-500 shadow-[0_0_15px_rgba(0,255,65,0.1)]">
              {/* Animated Header */}
              <div className="h-1 w-full bg-gradient-to-r from-green-900 via-hacker-green to-green-900 animate-pulse"></div>
              
              <div className="p-6">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <div className="flex items-center gap-2 text-hacker-green mb-1">
                        <Search className="w-4 h-4" />
                        <h3 className="text-lg font-bold">ANALYSIS SUCCESSFUL</h3>
                      </div>
                      <p className="text-xs text-gray-500">Method: {result.analysisMethod} | Confidence: {result.confidenceScore}%</p>
                    </div>
                    
                    <div className="text-right">
                       <span className="text-[10px] text-gray-600 block uppercase mb-1">Target Function</span>
                       <span className="text-sm font-mono text-red-400 border border-red-900/50 bg-red-900/10 px-2 py-1 rounded">
                         {result.securityFeature}
                       </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      <div className="bg-black/50 border border-gray-800 p-4 rounded hover:border-gray-600 transition-colors">
                          <span className="text-[10px] text-blue-400 block mb-1 flex items-center gap-1"><Binary className="w-3 h-3"/> MEMORY OFFSET</span>
                          <span className="text-xl font-mono text-white tracking-widest">{result.offset}</span>
                      </div>
                      <div className="bg-black/50 border border-gray-800 p-4 rounded hover:border-gray-600 transition-colors">
                          <span className="text-[10px] text-pink-400 block mb-1 flex items-center gap-1"><Lock className="w-3 h-3"/> OPCODE REPLACEMENT</span>
                          <span className="text-xl font-mono text-white tracking-widest">{result.hex}</span>
                      </div>
                  </div>

                  <div className="mb-6">
                      <span className="text-xs text-gray-500 block mb-2">DESCRIPTION</span>
                      <p className="text-sm text-gray-300 leading-relaxed font-light border-l-2 border-gray-700 pl-4">
                        {result.description}
                      </p>
                  </div>

                  <div className="bg-gray-900/50 border border-gray-800 rounded p-4 group relative">
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] text-yellow-500 font-bold flex items-center gap-1"><Code className="w-3 h-3"/> C++ PATCH MACRO (MULTI-LINE)</span>
                        <button 
                            onClick={() => navigator.clipboard.writeText(result.patchCode)}
                            className="text-[10px] bg-gray-800 hover:bg-gray-700 text-white px-2 py-1 rounded transition-colors"
                        >
                            COPY CODE
                        </button>
                    </div>
                    {/* FIXED: Added overflow-x-auto and whitespace-pre to prevent text cutoff */}
                    <code className="block font-mono text-xs text-yellow-100/90 bg-black p-3 rounded border border-gray-800/50 select-all whitespace-pre overflow-x-auto">
                      {result.patchCode}
                    </code>
                  </div>
              </div>

              <div className="bg-red-900/10 border-t border-red-900/20 p-3 text-center">
                 <p className="text-[10px] text-red-400/70 flex items-center justify-center gap-2">
                    <AlertTriangle className="w-3 h-3" />
                    EDUCATIONAL USE ONLY. DO NOT USE ON LIVE SERVERS.
                 </p>
              </div>
            </div>
          )}
          
          {/* Placeholder state */}
          {!result && !isAnalyzing && (
              <div className="flex-1 border border-gray-800 border-dashed rounded-lg flex flex-col items-center justify-center text-gray-700 opacity-50">
                  <TerminalIcon className="w-16 h-16 mb-4" />
                  <p className="font-mono text-sm">SYSTEM READY // WAITING FOR BINARY</p>
              </div>
          )}

        </div>
      </main>
    </div>
  );
};

export default App;