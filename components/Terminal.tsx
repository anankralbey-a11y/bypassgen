import React, { useEffect, useRef } from 'react';
import { AnalysisLog } from '../types';

interface TerminalProps {
  logs: AnalysisLog[];
}

const Terminal: React.FC<TerminalProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Helper to highlight keywords in logs
  const renderMessage = (msg: string) => {
    if (msg.includes('[VERIFIED]')) {
      const parts = msg.split('[VERIFIED]');
      return (
        <span>
          {parts[0]}
          <span className="text-hacker-green font-bold bg-green-900/20 px-1 rounded">[VERIFIED]</span>
          {parts[1]}
        </span>
      );
    }
    if (msg.includes('[FIXED & VERIFIED]')) {
       const parts = msg.split('[FIXED & VERIFIED]');
       return (
         <span>
           {parts[0]}
           <span className="text-yellow-400 font-bold bg-yellow-900/20 px-1 rounded">[FIXED & VERIFIED]</span>
           {parts[1]}
         </span>
       );
    }
    if (msg.includes('[SAFE MODE FALLBACK]')) {
        const parts = msg.split('[SAFE MODE FALLBACK]');
        return (
          <span>
            {parts[0]}
            <span className="text-blue-400 font-bold bg-blue-900/20 px-1 rounded">[SAFE MODE FALLBACK]</span>
            {parts[1]}
          </span>
        );
    }
    // Highlight hex codes like 0x123ABC
    const hexRegex = /(0x[0-9A-Fa-f]+)/g;
    if (hexRegex.test(msg)) {
        const splitMsg = msg.split(hexRegex);
        return splitMsg.map((part, i) => 
            hexRegex.test(part) ? <span key={i} className="text-blue-300">{part}</span> : part
        );
    }

    return msg;
  };

  return (
    <div className="w-full h-64 bg-black border border-gray-800 rounded-md p-4 overflow-y-auto font-mono text-sm relative shadow-[0_0_10px_rgba(0,255,65,0.1)]">
      <div className="absolute top-2 right-2 opacity-50 text-xs text-gray-500 flex items-center gap-2">
        <div className="w-2 h-2 bg-hacker-green rounded-full animate-pulse"></div>
        SYS.LOG // MONITORING
      </div>
      {logs.map((log, index) => (
        <div key={index} className="mb-1 leading-relaxed">
          <span className="text-gray-600 text-[10px] mr-2">[{log.timestamp}]</span>
          <span className={`
            font-bold text-xs uppercase tracking-wider mr-2
            ${log.type === 'info' ? 'text-blue-500' : ''}
            ${log.type === 'success' ? 'text-hacker-green' : ''}
            ${log.type === 'warning' ? 'text-yellow-500' : ''}
            ${log.type === 'error' ? 'text-red-500' : ''}
            ${log.type === 'process' ? 'text-purple-400' : ''}
          `}>
            {log.type}:
          </span>
          <span className="text-gray-300 text-xs font-light tracking-wide">
            {renderMessage(log.message)}
          </span>
        </div>
      ))}
      <div ref={bottomRef} />
      
      {/* Blinking cursor effect */}
      <div className="mt-2 flex items-center gap-1">
        <span className="text-hacker-green font-bold">root@analyzer:~$</span> 
        <span className="animate-pulse w-2 h-4 bg-hacker-green block"></span>
      </div>
    </div>
  );
};

export default Terminal;