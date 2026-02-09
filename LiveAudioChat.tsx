
import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Note } from '../types';

interface Props {
  onClose: () => void;
  contextNote?: Note;
}

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const LiveAudioChat: React.FC<Props> = ({ onClose, contextNote }) => {
  const [isActive, setIsActive] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [status, setStatus] = useState<'Connecting' | 'Live' | 'Ivy Speaking' | 'Error'>('Connecting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const audioContexts = useRef<{
    input: AudioContext;
    output: AudioContext;
    inputGain: GainNode;
    outputGain: GainNode;
  } | null>(null);
  
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    startSession();
    return () => stopSession();
  }, []);

  const startSession = async () => {
    setErrorMessage(null);
    setStatus('Connecting');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const inputGain = inputCtx.createGain();
      const outputGain = outputCtx.createGain();
      
      outputGain.gain.value = 3.0;
      outputGain.connect(outputCtx.destination);
      
      audioContexts.current = { input: inputCtx, output: outputCtx, inputGain, outputGain };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            setStatus('Live');
            setIsActive(true);
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (e) => {
              if (isMuted || !isActive) return;
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) {
                int16[i] = inputData[i] * 32768;
              }
              const blob = {
                data: encode(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
              };
              sessionPromise.then(session => {
                if (isActive) {
                  session.sendRealtimeInput({ media: blob });
                }
              }).catch(() => {});
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData && audioContexts.current) {
              setStatus('Ivy Speaking');
              const { output, outputGain } = audioContexts.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, output.currentTime);
              const buffer = await decodeAudioData(decode(audioData), output, 24000, 1);
              const source = output.createBufferSource();
              source.buffer = buffer;
              source.connect(outputGain);
              source.addEventListener('ended', () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setStatus('Live');
              });
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
            }
            if (message.serverContent?.outputTranscription) {
              setTranscription(t => t + message.serverContent?.outputTranscription?.text);
            }
            if (message.serverContent?.turnComplete) {
              setTranscription('');
            }
            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => {
                try { s.stop(); } catch(e) {}
              });
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onerror: (e: any) => {
            console.error("Live Audio Session Error:", e);
            setStatus('Error');
            setErrorMessage("Network issue detected. Please check your connection and try again.");
          },
          onclose: () => {
            setIsActive(false);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          systemInstruction: `You are Ivy, a helpful academic tutor. Keep responses warm and concise. You are in a real-time voice session. Context: "${contextNote?.title || 'General'}". Response style: friendly, expert, conversational.`
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (err: any) {
      console.error(err);
      setStatus('Error');
      setErrorMessage(err.message || "Could not start audio session. Please verify mic permissions.");
    }
  };

  const stopSession = () => {
    setIsActive(false);
    
    // Disconnect audio processors immediately
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }

    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch (e) {}
      sessionRef.current = null;
    }
    
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(t => t.stop());
      micStreamRef.current = null;
    }
    
    sourcesRef.current.forEach(s => {
      try { s.stop(); } catch(e) {}
    });
    sourcesRef.current.clear();

    if (audioContexts.current) {
      audioContexts.current.input.close().catch(() => {});
      audioContexts.current.output.close().catch(() => {});
      audioContexts.current = null;
    }
    
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[2000] bg-black flex flex-col items-center justify-between p-6 animate-in fade-in duration-500 font-sans select-none overflow-hidden">
      
      {/* Top Header Section */}
      <header className="w-full flex items-center justify-center z-20 pt-4">
        <div className="flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full backdrop-blur-md border border-white/10 shadow-lg">
          <svg className="w-4 h-4 text-indigo-400 animate-pulse" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="8" />
          </svg>
          <span className="text-white text-xs font-black uppercase tracking-[0.2em]">Ivy Live Session</span>
        </div>
      </header>

      {/* Central Visualization Section */}
      <div className="flex-1 w-full flex flex-col items-center justify-center relative z-20">
        <div className="text-center max-w-sm px-10">
           {status === 'Ivy Speaking' ? (
             <div className="w-64 h-64 rounded-full flex items-center justify-center mx-auto mb-12 relative">
                <div className="absolute inset-0 bg-indigo-500/10 blur-[80px] animate-pulse" />
                <div className="w-40 h-40 rounded-full border border-white/10 flex items-center justify-center">
                   <div className="w-6 h-6 bg-white rounded-full animate-ping shadow-[0_0_20px_white]" />
                </div>
             </div>
           ) : (
             <div className="w-32 h-32 rounded-full border border-white/5 mx-auto mb-12 flex items-center justify-center">
               <div className="w-1.5 h-1.5 bg-indigo-500/60 rounded-full animate-pulse" />
             </div>
           )}
           
           <p className="text-white/90 text-2xl font-light leading-relaxed tracking-tight transition-all duration-700 h-24 flex items-center justify-center italic">
             {transcription || (status === 'Connecting' ? 'Connecting to Elite Brain...' : 'Listening...')}
           </p>
        </div>
      </div>

      {/* Fluid Gemini-style Gradient at Bottom */}
      <div className="absolute bottom-0 left-0 right-0 h-[45vh] pointer-events-none z-10 overflow-hidden">
        <div className="absolute bottom-[-10%] left-[-10%] right-[-10%] h-full opacity-60 mix-blend-screen transition-all duration-1000">
           <div className={`fluid-gradient-bar w-full h-full ${status === 'Ivy Speaking' ? 'active' : ''}`} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
      </div>

      {/* Bottom Control Bar */}
      <footer className="w-full flex items-center justify-center gap-8 pb-12 z-20">
        <button 
          onClick={() => setIsMuted(!isMuted)}
          className={`w-16 h-16 rounded-[2rem] flex items-center justify-center transition-all border-2 ${!isMuted ? 'bg-white text-black border-white shadow-[0_0_20px_rgba(255,255,255,0.3)]' : 'bg-rose-600 text-white border-rose-600 shadow-[0_0_20px_rgba(225,29,72,0.3)]'}`}
        >
          {isMuted ? (
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          ) : (
            <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.9 14.47 17 12 17s-4.52-2.1-4.93-5.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 4.4 4.15 7.86 8.66 7.86v3c0 .55.45 1 1 1s1-.45 1-1v-3c4.51 0 8.17-3.46 8.66-7.86.09-.6-.39-1.14-1-1.14z" />
            </svg>
          )}
        </button>

        <button 
          onClick={stopSession}
          className="w-16 h-16 rounded-[2rem] bg-slate-900 flex items-center justify-center text-white border-2 border-white/20 hover:bg-slate-800 transition-all shadow-xl"
        >
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </footer>

      <style>{`
        .fluid-gradient-bar {
          background: linear-gradient(
            -45deg, 
            #4f46e5, 
            #7c3aed, 
            #2563eb, 
            #0891b2, 
            #4f46e5
          );
          background-size: 400% 400%;
          filter: blur(80px);
          animation: fluid-bg 15s ease infinite;
          transform: translateY(20%);
          opacity: 0.3;
          transition: all 1s ease;
        }

        .fluid-gradient-bar.active {
          animation: fluid-bg 4s ease infinite;
          opacity: 0.8;
          transform: translateY(10%) scale(1.1);
          filter: blur(60px);
        }

        @keyframes fluid-bg {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
      `}</style>
    </div>
  );
};
