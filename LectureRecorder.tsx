
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Note } from '../types';
import { LogoIcon } from '../App';
import { synthesizeLecture } from '../services/geminiService';

interface Props {
  onSave: (note: Note) => void;
  onCancel: () => void;
}

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export const LectureRecorder: React.FC<Props> = ({ onSave, onCancel }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcriptWords, setTranscriptWords] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [synthesis, setSynthesis] = useState<{ summary: string; arrangement: string; topics: string[] } | null>(null);
  const [title, setTitle] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  
  const isRecordingRef = useRef(false);
  const sessionRef = useRef<any>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const postGainRef = useRef<GainNode | null>(null);
  
  const transcriptBuffer = useRef('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const analyserRef = useRef<AnalyserNode | null>(null);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(() => {
    if (scrollRef.current) {
      const target = scrollRef.current;
      target.scrollTo({
        top: target.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [transcriptWords]);

  useEffect(() => {
    if (isRecording && canvasRef.current && analyserRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const analyser = analyserRef.current;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const draw = () => {
        if (!ctx) return;
        animationRef.current = requestAnimationFrame(draw);
        analyser.getByteTimeDomainData(dataArray);

        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          const v = (dataArray[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / bufferLength);
        setMicLevel(rms);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        ctx.lineWidth = 3;
        ctx.strokeStyle = rms > 0.002 ? '#6366f1' : '#475569';
        ctx.beginPath();

        const sliceWidth = canvas.width * 1.0 / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i] / 128.0;
          const y = v * canvas.height / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }

        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();
      };
      draw();
    } else {
      cancelAnimationFrame(animationRef.current);
      setMicLevel(0);
    }
    return () => cancelAnimationFrame(animationRef.current);
  }, [isRecording]);

  const startRecording = async () => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      
      audioCtxRef.current = audioCtx;
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        } 
      });
      streamRef.current = stream;

      const source = audioCtx.createMediaStreamSource(stream);
      
      const hpFilter = audioCtx.createBiquadFilter();
      hpFilter.type = 'highpass';
      hpFilter.frequency.setValueAtTime(100, audioCtx.currentTime);

      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-50, audioCtx.currentTime); 
      compressor.knee.setValueAtTime(30, audioCtx.currentTime);
      compressor.ratio.setValueAtTime(4, audioCtx.currentTime); 
      compressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
      compressor.release.setValueAtTime(0.25, audioCtx.currentTime);

      const postGain = audioCtx.createGain();
      postGain.gain.setValueAtTime(4.0, audioCtx.currentTime); 
      postGainRef.current = postGain;
      
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      analyserRef.current = analyser;

      source.connect(hpFilter);
      hpFilter.connect(compressor);
      compressor.connect(postGain);
      postGain.connect(analyser);

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            setIsRecording(true);
            setTranscriptWords([]);
            transcriptBuffer.current = '';
            
            const scriptProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (e) => {
              if (!isRecordingRef.current) return;
              
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) {
                int16[i] = Math.max(-1, Math.min(1, inputData[i])) * 32767;
              }
              
              const blob = {
                data: encode(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
              };
              
              sessionPromise.then(session => {
                if (isRecordingRef.current) {
                  session.sendRealtimeInput({ media: blob });
                }
              }).catch(() => {});
            };
            
            postGain.connect(scriptProcessor);
            scriptProcessor.connect(audioCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              if (!text) return;
              
              transcriptBuffer.current += text + " ";
              const newWords = text.split(/\s+/).filter(w => w.length > 0);
              if (newWords.length > 0) {
                setTranscriptWords(prev => [...prev, ...newWords]);
              }
            }
          },
          onerror: (e) => {
            console.error("Transcription Fatal Error:", e);
            setIsRecording(false);
          },
          onclose: () => setIsRecording(false)
        },
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          systemInstruction: 'You are a high-speed verbatim academic scribe. Do NOT wait for pauses or sentence completions. Transcribe and emit every single word as a continuous, immediate stream. Your output must be gapless and precisely follow the audio timeline word-for-word. Do not summarize or pause for clarity; prioritize real-time data output.'
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error(err);
      alert("System failed to initialize High-Fidelity Capture.");
    }
  };

  const stopRecording = async () => {
    setIsRecording(false);
    isRecordingRef.current = false;

    // Disconnect audio graph before closing session to prevent "Cancelled" errors
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    if (postGainRef.current) {
      postGainRef.current.disconnect();
      postGainRef.current = null;
    }

    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch (e) {}
      sessionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    
    if (transcriptBuffer.current.trim().length < 5) {
      alert("No speech detected in the current session.");
      return;
    }

    setIsProcessing(true);
    try {
      const result = await synthesizeLecture(transcriptBuffer.current);
      setSynthesis(result);
      setTitle(`Lecture: ${new Date().toLocaleDateString()} @ ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    } catch (e) {
      console.error(e);
      setSynthesis({
        summary: "Neural synthesis timed out. Transcript preserved below.",
        arrangement: transcriptBuffer.current,
        topics: ["Manual Capture"]
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = () => {
    if (!title.trim() || !synthesis) return;
    const newNote: Note = {
      id: Math.random().toString(36).substr(2, 9),
      title: title.trim(),
      content: `### VERBATIM TRANSCRIPT\n${transcriptBuffer.current}\n\n### ANALYSIS\n${synthesis.summary}\n\n### STRUCTURE\n${synthesis.arrangement}`,
      timestamp: Date.now(),
      mastery: 0,
      sourceType: 'recorded',
      suggestedTopics: synthesis.topics
    };
    onSave(newNote);
  };

  if (synthesis) {
    return (
      <div className="space-y-8 animate-in slide-in-from-bottom-6 duration-700 py-4 max-w-3xl mx-auto">
        <div className="p-10 bg-white dark:bg-slate-900 rounded-[3.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl">
           <div className="flex items-center gap-5 mb-10">
              <div className="w-16 h-16 bg-indigo-600 text-white rounded-[1.5rem] flex items-center justify-center text-3xl shadow-xl shadow-indigo-500/20">💎</div>
              <div>
                 <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Capture Complete</h3>
                 <p className="text-indigo-500 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-widest mt-1">High-Accuracy Data Finalized</p>
              </div>
           </div>

           <div className="space-y-6">
              <div>
                 <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3 px-1">Note Title</label>
                 <input 
                    type="text" value={title} onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-6 py-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-black outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                 />
              </div>

              <div className="grid gap-6">
                 <div className="p-6 bg-slate-50 dark:bg-slate-950/30 rounded-3xl border border-slate-100 dark:border-slate-800">
                    <p className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase mb-3 tracking-widest">Structural Insights</p>
                    <p className="text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed line-clamp-4">{synthesis.summary}</p>
                 </div>
              </div>
           </div>

           <div className="mt-10 flex flex-col sm:flex-row gap-4">
              <button onClick={handleSave} className="flex-[2] bg-indigo-600 text-white py-6 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-indigo-600/20 active:scale-95 transition-all">
                Archive Subject Asset
              </button>
              <button onClick={() => setSynthesis(null)} className="flex-1 px-8 py-6 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-2xl font-black uppercase text-xs">
                Discard
              </button>
           </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6 flex flex-col items-center justify-center text-center animate-in fade-in duration-1000">
      {isProcessing ? (
        <div className="space-y-10 py-20">
           <div className="relative w-40 h-40 mx-auto">
              <div className="absolute inset-0 border-4 border-indigo-600/20 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center text-6xl">🧠</div>
           </div>
           <div>
              <h3 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter mb-4">Neural Architecture</h3>
              <p className="text-indigo-600 dark:text-indigo-400 font-black text-[12px] uppercase tracking-[0.5em] animate-pulse">Running Synthesis...</p>
           </div>
        </div>
      ) : isRecording ? (
        <div className="w-full max-w-4xl space-y-12 px-4">
           {/* Waveform Visualization */}
           <div className="relative w-full space-y-4">
              <div className="relative w-full h-40 flex items-center justify-center overflow-hidden rounded-[2.5rem] bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-inner">
                <canvas ref={canvasRef} width={800} height={160} className="w-full h-full opacity-60" />
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 dark:via-black/5 to-transparent pointer-events-none" />
                <div className="absolute top-6 left-6 flex items-center gap-3">
                   <div className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.5)]" />
                   <span className="text-[10px] font-black text-rose-500 uppercase tracking-[0.3em]">Gapless Stream Active</span>
                </div>
                <div className="absolute bottom-6 right-6">
                   <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest px-3 py-1 bg-white/10 rounded-lg backdrop-blur-sm border border-white/10">Zero-Latency Protocol</span>
                </div>
              </div>
              
              {/* Audio Fidelity Meter */}
              <div className="max-w-xs mx-auto space-y-2 px-6">
                 <div className="flex justify-between items-center text-[9px] font-black text-slate-400 uppercase tracking-widest">
                    <span>Fidelity Engine</span>
                    <span className={micLevel > 0.001 ? 'text-indigo-500' : ''}>BROADCAST RANGE</span>
                 </div>
                 <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-75 rounded-full ${micLevel > 0.005 ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]' : 'bg-slate-300 dark:bg-slate-700'}`}
                      style={{ width: `${Math.min(100, micLevel * 1000)}%` }}
                    />
                 </div>
              </div>
           </div>
           
           {/* Word-by-Word Live Transcript */}
           <div 
             className="w-full bg-white dark:bg-slate-900/60 p-10 rounded-[3rem] border border-slate-100 dark:border-slate-800 min-h-[320px] max-h-[450px] overflow-y-auto shadow-2xl relative no-scrollbar" 
             ref={scrollRef}
           >
              <div className="flex flex-wrap gap-x-2 gap-y-3">
                 {transcriptWords.length === 0 ? (
                   <div className="w-full text-center py-20">
                      <p className="text-slate-300 dark:text-slate-700 text-2xl font-light italic mb-4">Establishing digital link...</p>
                      <p className="text-slate-400 dark:text-slate-600 text-[10px] font-bold uppercase tracking-widest">Verbatim timeline initializing</p>
                   </div>
                 ) : (
                   transcriptWords.map((word, i) => (
                     <span 
                       key={i} 
                       className="text-2xl md:text-3xl font-medium text-slate-800 dark:text-slate-200 animate-in fade-in slide-in-from-bottom-2 duration-300 inline-block hover:text-indigo-500 transition-colors"
                     >
                       {word}
                     </span>
                   ))
                 )}
                 {isRecording && <span className="w-2 h-8 bg-indigo-500 inline-block animate-pulse rounded-full ml-1 self-end" />}
              </div>
           </div>

           <button onClick={stopRecording} className="group relative bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-16 py-7 rounded-[2rem] font-black uppercase tracking-[0.3em] text-sm shadow-2xl active:scale-95 transition-all overflow-hidden">
             <div className="absolute inset-0 bg-rose-600 translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
             <span className="relative z-10 flex items-center gap-4">
               <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
               Finalize Subject Capture
             </span>
           </button>
        </div>
      ) : (
        <div className="space-y-12 max-w-lg mx-auto py-10">
           <div className="relative group">
              <div className="absolute inset-0 bg-indigo-500/20 blur-3xl rounded-full scale-150 opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
              <div className="relative w-40 h-40 bg-white dark:bg-slate-900 rounded-[3rem] flex items-center justify-center text-7xl mx-auto border border-slate-100 dark:border-slate-800 shadow-xl transition-transform group-hover:scale-105 duration-700">🎙️</div>
           </div>
           
           <div className="space-y-4">
              <h3 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter uppercase leading-tight">Forensic Scribe</h3>
              <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed">Broadcast-quality transcription for complex academic lectures. Features zero-latency gapless streaming for absolute verbatim recall.</p>
           </div>

           <div className="flex flex-col gap-6">
              <button 
                onClick={startRecording} 
                className="w-full bg-indigo-600 text-white py-7 rounded-[2.5rem] font-black uppercase tracking-[0.4em] text-xs shadow-2xl hover:bg-indigo-700 active:scale-95 transition-all flex items-center justify-center gap-4 group"
              >
                <div className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                Initialize Capture
              </button>
              <button 
                onClick={onCancel} 
                className="text-slate-400 dark:text-slate-600 font-black uppercase tracking-widest text-[10px] hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                Return to Command
              </button>
           </div>
        </div>
      )}
    </div>
  );
};
