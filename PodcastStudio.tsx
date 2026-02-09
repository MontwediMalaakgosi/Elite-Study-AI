
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Note, PersistentPodcastState } from '../types';
import { generatePodcastScript, generatePodcastAudio, getPodcastInterruption } from '../services/geminiService';
import { LogoIcon } from '../App';

interface Props {
  notes: Note[];
  persistentState: PersistentPodcastState | null;
  setPersistentState: (state: PersistentPodcastState | null) => void;
  onCancel: () => void;
  onSaveAsNote: (note: Note) => void;
}

const VOICE_OPTIONS = [
  { name: 'Kore', label: 'Balanced' },
  { name: 'Puck', label: 'Dynamic' },
  { name: 'Fenrir', label: 'Deep' },
  { name: 'Zephyr', label: 'Airy' },
  { name: 'Charon', label: 'Formal' }
];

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

// Utility to export AudioBuffer to WAV
function audioBufferToWav(buffer: AudioBuffer) {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const bufferWav = new ArrayBuffer(length);
  const view = new DataView(bufferWav);
  const channels = [];
  let i;
  let sample;
  let offset = 0;
  let pos = 0;

  function setUint16(data: number) { view.setUint16(pos, data, true); pos += 2; }
  function setUint32(data: number) { view.setUint32(pos, data, true); pos += 4; }

  setUint32(0x46464952); // "RIFF"
  setUint32(length - 8);
  setUint32(0x45564157); // "WAVE"
  setUint32(0x20746d66); // "fmt "
  setUint32(16);
  setUint16(1); // PCM
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan);
  setUint16(numOfChan * 2);
  setUint16(16);
  setUint32(0x61746164); // "data"
  setUint32(length - pos - 4);

  for (i = 0; i < numOfChan; i++) channels.push(buffer.getChannelData(i));

  while (pos < length) {
    for (i = 0; i < numOfChan; i++) {
      sample = Math.max(-1, Math.min(1, channels[i][offset]));
      sample = (sample < 0 ? sample * 0x8000 : sample * 0x7FFF) | 0;
      view.setInt16(pos, sample, true);
      pos += 2;
    }
    offset++;
  }

  return new Blob([bufferWav], { type: 'audio/wav' });
}

export const PodcastStudio: React.FC<Props> = ({ notes, persistentState, setPersistentState, onCancel, onSaveAsNote }) => {
  const [selectedNoteId, setSelectedNoteId] = useState(persistentState?.selectedNoteId || notes[0]?.id || '');
  const [mode, setMode] = useState<'monologue' | 'debate'>(persistentState?.mode || 'monologue');
  const [speakerA, setSpeakerA] = useState(persistentState?.speakerA || { name: 'Professor Ivy', voice: 'Kore' });
  const [speakerB, setSpeakerB] = useState(persistentState?.speakerB || { name: 'Dr. Sage', voice: 'Puck' });

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(persistentState?.playbackProgress || 0);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef(0);
  const pauseTimeRef = useRef(persistentState?.pauseTime || 0);
  const progressIntervalRef = useRef<number | null>(null);

  const selectedNote = notes.find(n => n.id === selectedNoteId);

  // Sync setup state to persistentState whenever they change locally (only if not generating/ready)
  useEffect(() => {
    if (!persistentState?.audioReady && !persistentState?.isGenerating) {
      setPersistentState({
        ...persistentState!,
        selectedNoteId,
        mode,
        speakerA,
        speakerB
      });
    }
  }, [selectedNoteId, mode, speakerA, speakerB]);

  // Sync progress back to persistent state whenever it changes
  useEffect(() => {
    if (persistentState?.audioReady) {
      setPersistentState({
        ...persistentState,
        playbackProgress,
        pauseTime: pauseTimeRef.current
      });
    }
  }, [playbackProgress]);

  const wordsBySpeaker = useMemo(() => {
    if (!persistentState?.transcript) return [];
    let cumulativeWordCount = 0;
    return persistentState.transcript.map(line => {
      const words = line.text.split(' ').map((w, i) => ({
        text: w,
        globalIndex: cumulativeWordCount++
      }));
      return { speaker: line.speaker, words };
    });
  }, [persistentState?.transcript]);

  const totalWordsCount = useMemo(() => {
    return wordsBySpeaker.reduce((acc, curr) => acc + curr.words.length, 0);
  }, [wordsBySpeaker]);

  const handleGenerate = async () => {
    if (!selectedNote) return;
    
    // Explicitly update global app state that we are generating
    const newStateBase = {
      ...persistentState!,
      isGenerating: true,
      status: 'Crafting Academic Script...',
      audioReady: false,
      selectedNoteId,
      mode,
      speakerA,
      speakerB,
      playbackProgress: 0,
      pauseTime: 0
    };
    setPersistentState(newStateBase);
    
    setPlaybackProgress(0);
    pauseTimeRef.current = 0;
    
    try {
      const { rawText, transcript: parsedTranscript } = await generatePodcastScript(
        selectedNote.title, selectedNote.content, mode, speakerA.name, mode === 'debate' ? speakerB.name : undefined
      );
      
      setPersistentState({ ...newStateBase, isGenerating: true, status: 'Synthesizing Master Voices...' });

      const base64Audio = await generatePodcastAudio(
        rawText, mode, speakerA.voice, mode === 'debate' ? speakerB.voice : undefined, speakerA.name, speakerB.name
      );
      
      const audioData = decode(base64Audio);
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      const buffer = await decodeAudioData(audioData, audioContextRef.current, 24000, 1);
      
      setPersistentState({
        isGenerating: false,
        status: 'Broadcast Ready',
        audioReady: true,
        transcript: parsedTranscript,
        audioBuffer: buffer,
        mode,
        speakerA,
        speakerB,
        selectedNoteId,
        playbackProgress: 0,
        pauseTime: 0
      });
    } catch (error) {
      console.error(error);
      alert("Podcast synthesis failed.");
      setPersistentState({ ...persistentState!, isGenerating: false, status: 'Synthesis Failed' });
    }
  };

  const startProgressTracker = () => {
    if (progressIntervalRef.current) window.clearInterval(progressIntervalRef.current);
    progressIntervalRef.current = window.setInterval(() => {
      if (!audioContextRef.current || !persistentState?.audioBuffer || !isPlaying) return;
      const current = audioContextRef.current.currentTime - startTimeRef.current;
      const prog = (current / persistentState.audioBuffer.duration) * 100;
      setPlaybackProgress(Math.min(100, prog));
      if (prog >= 100) {
        setIsPlaying(false);
        setPlaybackProgress(100);
        window.clearInterval(progressIntervalRef.current!);
      }
    }, 50);
  };

  const togglePlayback = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    if (!persistentState?.audioBuffer) return;

    if (isPlaying) {
      sourceNodeRef.current?.stop();
      pauseTimeRef.current = audioContextRef.current.currentTime - startTimeRef.current;
      setIsPlaying(false);
    } else {
      const source = audioContextRef.current.createBufferSource();
      source.buffer = persistentState.audioBuffer;
      source.connect(audioContextRef.current.destination);
      const offset = pauseTimeRef.current % persistentState.audioBuffer.duration;
      source.start(0, offset);
      startTimeRef.current = audioContextRef.current.currentTime - offset;
      sourceNodeRef.current = source;
      setIsPlaying(true);
      startProgressTracker();
      source.onended = () => { if (sourceNodeRef.current === source) setIsPlaying(false); };
    }
  };

  const handleExport = () => {
    if (!persistentState?.audioBuffer) return;
    const blob = audioBufferToWav(persistentState.audioBuffer);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Broadcast_${selectedNote?.title.replace(/\s+/g, '_')}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveToVault = () => {
    if (!persistentState?.transcript) return;
    const fullText = persistentState.transcript.map(l => `${l.speaker}: ${l.text}`).join('\n\n');
    const newNote: Note = {
      id: Math.random().toString(36).substr(2, 9),
      title: `Podcast Transcript: ${selectedNote?.title}`,
      content: fullText,
      timestamp: Date.now(),
      mastery: 0,
      sourceType: 'text'
    };
    onSaveAsNote(newNote);
    alert("Transcript saved to Study Vault.");
  };

  const currentWordIndex = Math.floor((playbackProgress / 100) * totalWordsCount);

  return (
    <div className="max-w-7xl mx-auto animate-in fade-in duration-700 flex flex-col pb-40 px-4">
      {/* HUD Header */}
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-xl">
            <LogoIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tighter uppercase leading-none">Intelligence Broadcast</h2>
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">AI Academic Broadcasting</p>
          </div>
        </div>
        <button 
          onClick={() => { 
            setPersistentState({
              isGenerating: false,
              status: '',
              audioReady: false,
              transcript: [],
              audioBuffer: null,
              mode: 'monologue',
              speakerA: { name: 'Professor Ivy', voice: 'Kore' },
              speakerB: { name: 'Dr. Sage', voice: 'Puck' },
              selectedNoteId: '',
              playbackProgress: 0,
              pauseTime: 0
            }); 
            onCancel(); 
          }} 
          className="px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-[10px] font-black text-slate-500 uppercase tracking-widest hover:text-rose-500 transition-colors"
        >
          Terminate Studio
        </button>
      </div>

      {!persistentState?.audioReady && !persistentState?.isGenerating ? (
        <div className="grid lg:grid-cols-2 gap-8 h-full overflow-y-auto no-scrollbar">
          <div className="glass-panel p-10 rounded-[3rem] shadow-xl space-y-10 border border-white dark:border-white/5">
            <h3 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">Studio Setup</h3>
            
            <div className="space-y-8">
              <div>
                <label className="block text-[11px] font-black text-indigo-500 uppercase tracking-widest mb-4 px-1">Knowledge Source</label>
                <select 
                  value={selectedNoteId}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  className="w-full px-6 py-5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-slate-200 dark:border-slate-800 focus:ring-4 focus:ring-indigo-500/10 outline-none text-slate-900 dark:text-white font-black transition-all"
                >
                  <option value="" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Select a Note...</option>
                  {notes.map(n => <option key={n.id} value={n.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">{n.title}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black text-indigo-500 uppercase tracking-widest mb-4 px-1">Dialogue Mode</label>
                <div className="grid grid-cols-2 gap-4">
                  <button onClick={() => setMode('monologue')} className={`p-5 rounded-3xl border-2 transition-all flex flex-col items-center gap-2 ${mode === 'monologue' ? 'bg-indigo-600 border-indigo-600 text-white shadow-xl' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400'}`}>
                    <span className="text-3xl">👨‍🏫</span><span className="font-black text-[10px] uppercase tracking-widest">Master Solo</span>
                  </button>
                  <button onClick={() => setMode('debate')} className={`p-5 rounded-3xl border-2 transition-all flex flex-col items-center gap-2 ${mode === 'debate' ? 'bg-indigo-600 border-indigo-600 text-white shadow-xl' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400'}`}>
                    <span className="text-3xl">👥</span><span className="font-black text-[10px] uppercase tracking-widest">Scholar Duel</span>
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6 pt-6 border-t dark:border-white/5">
                <div className="space-y-4">
                  <label className="block text-[11px] font-black text-indigo-500 uppercase tracking-widest px-1">Host Alpha Identity</label>
                  <input 
                    type="text" 
                    value={speakerA.name} 
                    onChange={(e) => setSpeakerA({ ...speakerA, name: e.target.value })} 
                    className="w-full px-5 py-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-400" 
                    placeholder="Identity Name..."
                  />
                  <select 
                    value={speakerA.voice} 
                    onChange={(e) => setSpeakerA({ ...speakerA, voice: e.target.value })} 
                    className="w-full px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-900 font-bold text-[10px] text-slate-700 dark:text-white border-none"
                  >
                    {VOICE_OPTIONS.map(v => <option key={v.name} value={v.name} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">{v.label} Voice</option>)}
                  </select>
                </div>
                {mode === 'debate' && (
                  <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
                    <label className="block text-[11px] font-black text-rose-500 uppercase tracking-widest px-1">Host Beta Identity</label>
                    <input 
                      type="text" 
                      value={speakerB.name} 
                      onChange={(e) => setSpeakerB({ ...speakerB, name: e.target.value })} 
                      className="w-full px-5 py-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500 placeholder:text-slate-400" 
                      placeholder="Identity Name..."
                    />
                    <select 
                      value={speakerB.voice} 
                      onChange={(e) => setSpeakerB({ ...speakerB, voice: e.target.value })} 
                      className="w-full px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-900 font-bold text-[10px] text-slate-700 dark:text-white border-none"
                    >
                      {VOICE_OPTIONS.map(v => <option key={v.name} value={v.name} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">{v.label} Voice</option>)}
                    </select>
                  </div>
                )}
              </div>
              <button 
                onClick={handleGenerate} 
                disabled={!selectedNoteId}
                className="w-full bg-indigo-600 text-white py-7 rounded-3xl font-black uppercase tracking-[0.3em] text-sm shadow-2xl active:scale-95 transition-all disabled:opacity-30 disabled:grayscale"
              >
                Launch Intelligence Broadcast
              </button>
            </div>
          </div>
          <div className="hidden lg:flex flex-col items-center justify-center p-20 text-center opacity-40">
            <div className="w-48 h-48 bg-slate-100 dark:bg-slate-900 rounded-[4rem] flex items-center justify-center text-7xl border border-slate-200 dark:border-slate-800 mb-8">📡</div>
            <h4 className="text-2xl font-black uppercase tracking-[0.2em]">Studio Standby</h4>
          </div>
        </div>
      ) : persistentState?.isGenerating ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-12 glass-panel rounded-[4rem] animate-pulse border border-white dark:border-white/10">
           <div className="relative w-64 h-64 mb-16">
              <div className="absolute inset-0 border-[6px] border-indigo-600/20 rounded-full"></div>
              <div className="absolute inset-0 border-[6px] border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <div className="absolute inset-8 border-[6px] border-indigo-400 border-b-transparent rounded-full animate-spin [animation-duration:3s]"></div>
              <div className="absolute inset-0 flex items-center justify-center text-7xl">🧪</div>
           </div>
           <h3 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tighter mb-4">Neural Synthesis</h3>
           <p className="text-indigo-600 dark:text-indigo-400 font-black text-[12px] uppercase tracking-[0.5em] animate-pulse">{persistentState.status}</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8 h-full overflow-hidden pb-24">
          <div className="lg:col-span-5 flex flex-col gap-6 h-full">
            <div className="glass-panel p-10 rounded-[3.5rem] flex flex-col items-center justify-center text-center space-y-10 relative overflow-hidden shadow-2xl shrink-0">
               <div className="relative w-56 h-56 md:w-64 md:h-64 bg-slate-900 rounded-full flex items-center justify-center border-[6px] border-white dark:border-slate-800 overflow-hidden group shadow-[0_0_80px_rgba(79,70,229,0.15)]">
                  <div className={`flex gap-2.5 h-32 items-center transition-all duration-500 ${isPlaying ? 'scale-100 opacity-100' : 'scale-90 opacity-40'}`}>
                     {[...Array(15)].map((_, i) => (
                       <div key={i} className="w-1.5 bg-indigo-500 rounded-full transition-all duration-300" style={{ height: isPlaying ? `${15 + Math.random() * 85}%` : '8px', animationDelay: `${i * 0.05}s` }} />
                     ))}
                  </div>
                  <div className="absolute inset-0 bg-indigo-950/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-all duration-500 cursor-pointer backdrop-blur-sm" onClick={togglePlayback}>
                    {isPlaying ? <span className="text-white text-5xl">⏸</span> : <span className="text-white text-5xl">▶</span>}
                  </div>
               </div>
               <div className="w-full space-y-2">
                  <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter line-clamp-1">{selectedNote?.title}</h3>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-4">
                     <div className="h-full bg-indigo-600 transition-all duration-200 shadow-[0_0_15px_rgba(79,70,229,0.5)]" style={{ width: `${playbackProgress}%` }} />
                  </div>
                  <div className="flex gap-4">
                    <button onClick={handleExport} className="flex-1 py-3 px-4 bg-slate-900 dark:bg-indigo-600 text-white rounded-2xl font-black uppercase text-[9px] tracking-widest shadow-xl">Export Audio</button>
                    <button onClick={handleSaveToVault} className="flex-1 py-3 px-4 border-2 border-slate-900 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-2xl font-black uppercase text-[9px] tracking-widest">Save to Vault</button>
                  </div>
               </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col h-full min-h-[500px]">
            <div className="glass-panel rounded-[3.5rem] flex flex-col h-full border border-white dark:border-white/5 overflow-hidden shadow-2xl">
               <div className="px-10 py-6 border-b dark:border-white/5 bg-white/50 dark:bg-slate-900/50 flex justify-between items-center backdrop-blur-md sticky top-0 z-10">
                  <span className="text-[12px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.4em]">Master Transcript</span>
               </div>
               <div className="flex-1 overflow-y-auto px-10 py-10 space-y-12 no-scrollbar">
                  {wordsBySpeaker.map((line, idx) => (
                    <div key={idx} className="space-y-3">
                      <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-lg border ${line.speaker === speakerA.name ? 'bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-900/30' : 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-900/30'}`}>
                        {line.speaker}
                      </span>
                      <p className="text-xl font-medium leading-relaxed">
                        {line.words.map((w, wi) => {
                          const isPast = w.globalIndex < currentWordIndex;
                          const isCurrent = w.globalIndex === currentWordIndex;
                          return (
                            <span 
                              key={wi} 
                              className={`transition-all duration-300 inline-block mr-1.5 ${
                                isPast ? 'text-slate-900 dark:text-white opacity-100' : 
                                isCurrent ? 'text-indigo-600 dark:text-indigo-400 font-black scale-110' : 
                                'text-slate-300 dark:text-slate-700 opacity-60'
                              }`}
                            >
                              {w.text}
                            </span>
                          );
                        })}
                      </p>
                    </div>
                  ))}
               </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
