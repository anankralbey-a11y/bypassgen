export enum GameVersion {
  GLOBAL = 'Global',
  BGMI = 'BGMI',
  KOREA = 'Korea',
  VIETNAM = 'Vietnam',
  TAIWAN = 'Taiwan'
}

export enum Architecture {
  BIT_64 = '64-bit',
  BIT_32 = '32-bit'
}

export interface ElfHeaderInfo {
  isValid: boolean;
  is64Bit: boolean;
  endian: string;
  entryPoint: string;
  magic: string;
  machine: string;
}

export interface HexSnippet {
  offset: string;
  rawHex: string; // e.g. "FD 7B BB A9 C0 03 5F D6"
  relatedString?: string; // New: Stores "Ban", "Report" if found near this offset
}

export interface ScanResult {
  entropy: number;
  isEncrypted: boolean;
  foundStrings: string[];
  interestingOffsets: HexSnippet[];
  fileSize: number;
}

export interface BypassResult {
  filename: string;
  offset: string;
  hex: string;
  description: string;
  securityFeature: string; 
  patchCode: string;
  confidenceScore: number;
  analysisMethod: 'Deep Scan' | 'Pattern Match' | 'Heuristic' | 'Opcode Analysis' | 'Opcode Analysis (Fast Mode)' | 'Opcode Analysis (Deep Scan)' | 'XREF String Analysis';
}

export interface AnalysisLog {
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'process';
}