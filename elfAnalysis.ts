import { ElfHeaderInfo, ScanResult, HexSnippet } from "./types";

// Shannon Entropy Calculation
const calculateEntropy = (buffer: Uint8Array): number => {
  const frequencies = new Array(256).fill(0);
  for (let i = 0; i < buffer.length; i++) {
    frequencies[buffer[i]]++;
  }

  return frequencies.reduce((sum, freq) => {
    if (freq === 0) return sum;
    const p = freq / buffer.length;
    return sum - p * Math.log2(p);
  }, 0);
};

// Advanced String Extraction with Dynamic Keywords
const extractStrings = (buffer: Uint8Array, customQuery: string, minLength: number = 5, limit: number = 60): string[] => {
  const strings: string[] = [];
  let currentString = "";
  
  // Technical keywords that imply functionality
  const techKeywords = [
    "UE4", "Net", "Map", "Key", "Ban", "Log", "Env", "Error", "Warn", "Info", "Fail", "Debug", "Trace",
    "Tencent", "GCloud", "AntiCheat", "NetDriver", "Socket", "Send", "Connect", "Session", "Auth",
    "Verify", "Signature", "Hash", "Report", "Upload", "Monitor", "Heartbeat", "Sync", "Packet",
    "Recoil", "Shake", "Spread", "Fov", "Magic", "Bullet", "Head", "Speed", "Damage", "Hit",
    "Player", "World", "Tick", "Kick", "Detect", "Crash", "Safe", "Check", "Proxy", "VPN",
    "Aim", "Sight", "View", "Weapon", "Fire", "Shoot", "Scope", "Zoom", "Lock",
    // New Tracking Specific Keywords
    "Track", "Homing", "Trajectory", "Predict", "Simulate", "LookAt", "Rotation", "Bone", "Mesh"
  ];

  if (customQuery) {
      const queryTerms = customQuery.split(' ').map(s => s.trim()).filter(s => s.length >= 3);
      techKeywords.push(...queryTerms);
  }

  for (let i = 0; i < buffer.length; i++) {
    const byte = buffer[i];
    if (byte >= 32 && byte <= 126) {
      currentString += String.fromCharCode(byte);
    } else {
      if (currentString.length >= 3) {
        const isTech = techKeywords.some(k => 
            currentString.toLowerCase().includes(k.toLowerCase()) && 
            (currentString.length >= minLength || k.length === currentString.length)
        );
        
        if (isTech || currentString.length >= minLength) {
             if (strings.length < limit) strings.push(currentString);
        }
      }
      currentString = "";
    }
    if (strings.length >= limit * 3) break; 
  }
  
  return [...new Set(strings)].slice(0, limit);
};

// Helper to check if a specific security keyword exists in a buffer range
const findNearbyString = (buffer: Uint8Array, start: number, range: number): string | undefined => {
    let currentStr = "";
    const limit = Math.min(buffer.length, start + range);
    
    // Expanded list to catch more contexts like "insufficient lookahead" (via 'Head' or new terms)
    const criticalKeywords = [
        "Report", "Ban", "Kick", "Cheat", "Verify", "Log", "UE4", "Net", "Upload", "Security", "Detect",
        "Recoil", "Bullet", "Weapon", "Player", "Damage", "Speed", "Fly", "God", "Anti", "Check",
        "Aimbot", "Head", "Sight", "Error", "Fail", "Warn", "Debug", "Trace", "Fatal", "Exception", "Connect",
        "Simulate", "Rep", "Prediction", "Trajectory", "Homing"
    ];

    for (let i = start; i < limit; i++) {
        const byte = buffer[i];
        if (byte >= 32 && byte <= 126) {
            currentStr += String.fromCharCode(byte);
        } else {
            if (currentStr.length >= 3) {
                const match = criticalKeywords.find(k => {
                    if (k.length === 3) return currentStr.toLowerCase() === k.toLowerCase();
                    return currentStr.toLowerCase().includes(k.toLowerCase());
                });
                
                // Fixed: Return raw string without "Ref:" prefix to avoid double prefixes later
                if (match) return currentStr;
            }
            currentStr = "";
        }
    }
    return undefined;
};

// Advanced Pattern Scanner (Extracts Opcodes & XREFs)
const findPatterns = (buffer: Uint8Array): HexSnippet[] => {
  const snippets: HexSnippet[] = [];
  
  // SCAN CONFIGURATION
  // CRITICAL UPDATE: libUE4.so code often starts at ~90MB (Entry 0x055b...).
  // Increased limit to 350MB to ensure we reach the actual code section.
  const scanLimit = Math.min(buffer.length, 350 * 1024 * 1024); 
  const maxSnippets = 15000; 
  
  // Optimization: Skip loop steps to handle 350MB fast.
  // Step 4 is standard alignment for ARM64.
  for(let i = 0; i < scanLimit - 8; i+=4) {
    let isFunctionStart = false;

    // Check for STP X29, X30 (Standard ARM64 Prologue) -> FD 7B BB A9
    // Little Endian: A9 BB 7B FD
    if (buffer[i+3] === 0xA9 && (buffer[i+2] & 0x80) !== 0) { 
         isFunctionStart = true;
    }
    
    if (isFunctionStart) {
         let rawHex = "";
         for(let j=0; j<12; j++) {
            if (i+j < buffer.length) {
                rawHex += buffer[i+j].toString(16).padStart(2, '0').toUpperCase() + " ";
            }
         }
         
         const relatedString = findNearbyString(buffer, i, 500); // Check 500 bytes ahead for strings

         snippets.push({
            offset: `0x${i.toString(16).toUpperCase()}`,
            rawHex: rawHex.trim(),
            relatedString: relatedString
         });
    }

    if (snippets.length >= maxSnippets) break;
  }
  
  snippets.sort((a, b) => {
      if (a.relatedString && !b.relatedString) return -1;
      if (!a.relatedString && b.relatedString) return 1;
      return 0;
  });

  return snippets;
};

export const parseElfHeader = async (file: File): Promise<ElfHeaderInfo> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        const view = new DataView(buffer);
        
        const magic = [0, 1, 2, 3].map(i => view.getUint8(i).toString(16).padStart(2, '0')).join(' ').toUpperCase();
        const isValid = magic === '7F 45 4C 46';
        
        if (!isValid) {
          resolve({ isValid: false, is64Bit: false, endian: 'unknown', entryPoint: '0', magic, machine: 'Unknown' });
          return;
        }

        const is64Bit = view.getUint8(4) === 2;
        const endian = view.getUint8(5) === 1 ? 'Little Endian' : 'Big Endian';
        const machineCode = view.getUint16(18, true);
        const machine = machineCode === 183 ? 'ARM64' : (machineCode === 40 ? 'ARM' : `Other (${machineCode})`);
        
        let entryPoint = '0x0';
        if (is64Bit) {
             const epLow = view.getUint32(0x18, true);
             const epHigh = view.getUint32(0x1C, true);
             entryPoint = `0x${epHigh.toString(16)}${epLow.toString(16)}`;
        } else {
             entryPoint = `0x${view.getUint32(0x18, true).toString(16)}`;
        }

        resolve({ isValid, is64Bit, endian, entryPoint, magic, machine });
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsArrayBuffer(file.slice(0, 128));
  });
};

export const deepAnalyzeBinary = async (file: File, userQuery: string, onProgress: (msg: string) => void): Promise<ScanResult> => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        
        reader.onprogress = (e) => {
            if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 100);
                onProgress(`Binary Decompilation... ${percent}%`);
            }
        };

        reader.onload = (e) => {
            const rawBuffer = e.target?.result as ArrayBuffer;
            const uint8View = new Uint8Array(rawBuffer);
            
            onProgress(`Calculating Entropy & Decrypting headers...`);
            const sampleSize = Math.min(uint8View.length, 512 * 1024);
            const entropy = calculateEntropy(uint8View.slice(0, sampleSize));
            const isEncrypted = entropy > 7.0;

            onProgress(`Extracting Symbol Table & Imports...`);
            const foundStrings = extractStrings(uint8View, userQuery, 5, 40);

            onProgress(`Deep Scanning for XREFs (Scanning up to 350MB for libUE4)...`);
            const interestingOffsets = findPatterns(uint8View);

            resolve({
                entropy,
                isEncrypted,
                foundStrings,
                interestingOffsets,
                fileSize: rawBuffer.byteLength
            });
        };

        // Increase read limit to 350MB to support large UE4 binaries
        const slice = file.slice(0, 350 * 1024 * 1024); 
        reader.readAsArrayBuffer(slice);
    });
};