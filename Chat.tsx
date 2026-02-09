
import React, { useState, useRef, useEffect } from 'react';
import { Note, ChatMessage, ChatSession, AppView, User } from '../types';
import { chatWithNotesStream } from '../services/geminiService';
import { GenerateContentResponse } from "@google/genai";
import { LogoIcon } from '../App';
import { db } from '../services/db';
import { LiveAudioChat } from './LiveAudioChat';

interface Props {
  notes: Note[];
  initialTopic?: string;
  user: User;
  onLiveToggle?: (isOpen: boolean) => void;
  onOpenSettings?: () => void;
  isNavExpanded?: boolean;
}

export const Chat: React.FC<Props> = ({ notes, initialTopic, user, onLiveToggle, onOpenSettings, isNavExpanded }) => {
  const userId = user.id;
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string>('');
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); 
  const [isLiveOpen, setIsLiveOpen] = useState(false);
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ data: string, mimeType: string } | null>(null);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Async load sessions
  useEffect(() => {
    const load = async () => {
      const data = await db.getChatSessions(userId);
      setSessions(data);
    };
    load();
  }, [userId]);

  useEffect(() => {
    onLiveToggle?.(isLiveOpen);
  }, [isLiveOpen, onLiveToggle]);

  useEffect(() => {
    if (scrollRef.current) {
      const target = scrollRef.current;
      target.scrollTo({
        top: target.scrollHeight,
        behavior: isTyping ? 'auto' : 'smooth'
      });
    }
  }, [sessions, isTyping, currentSessionId]);

  useEffect(() => {
    if (initialTopic && notes.length > 0) {
      const note = notes.find(n => n.title.toLowerCase().includes(initialTopic.toLowerCase()));
      if (note) setSelectedNoteId(note.id);
      createNewSession(`Deep dive: ${initialTopic}`, initialTopic);
    }
  }, [initialTopic, notes]);

  const currentSession = sessions.find(s => s.id === currentSessionId);
  const selectedNote = notes.find(n => n.id === selectedNoteId);

  const createNewSession = async (title = 'New Study Session', prefill = '') => {
    const newSession: ChatSession = {
      id: Math.random().toString(36).substr(2, 9),
      title: title || 'New Chat',
      noteId: selectedNoteId || undefined,
      history: [],
      timestamp: Date.now(),
      lastActive: Date.now()
    };
    const updated = [newSession, ...sessions];
    setSessions(updated);
    setCurrentSessionId(newSession.id);
    await db.saveChatSession(userId, newSession);
    if (prefill) setInput(prefill);
    setIsSidebarOpen(false);
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = overrideText || input;
    if ((!textToSend.trim() && !selectedImage) || isTyping) return;
    
    const text = textToSend.trim();
    const image = selectedImage;
    setInput('');
    setSelectedImage(null);
    setIsAttachmentMenuOpen(false);
    
    let activeSessionId = currentSessionId;
    let activeSessions = [...sessions];
    
    if (!activeSessionId) {
      const newSession: ChatSession = {
        id: Math.random().toString(36).substr(2, 9),
        title: text.slice(0, 30) || (image ? 'Image Analysis' : 'New Chat'),
        noteId: selectedNoteId || undefined,
        history: [],
        timestamp: Date.now(),
        lastActive: Date.now()
      };
      activeSessions = [newSession, ...activeSessions];
      activeSessionId = newSession.id;
      setSessions(activeSessions);
      setCurrentSessionId(activeSessionId);
    }

    const userMsg: ChatMessage = { role: 'user', text: text || (image ? "What is in this image?" : ""), image: image || undefined };
    
    const updatedSessions = activeSessions.map(s => {
      if (s.id === activeSessionId) {
        return { 
          ...s, 
          history: [...s.history, userMsg],
          lastActive: Date.now()
        };
      }
      return s;
    });
    setSessions(updatedSessions);
    const sessionToSave = updatedSessions.find(s => s.id === activeSessionId)!;
    await db.saveChatSession(userId, sessionToSave);

    setIsTyping(true);

    try {
      const history = sessionToSave.history.slice(0, -1);
      const stream = await chatWithNotesStream(selectedNote?.content || '', userMsg.text, history, image || undefined);
      let fullModelText = '';
      const modelMsg: ChatMessage = { role: 'model', text: '' };
      
      setSessions(prev => prev.map(s => {
        if (s.id === activeSessionId) {
          return { ...s, history: [...s.history, modelMsg] };
        }
        return s;
      }));

      for await (const chunk of stream) {
        const c = chunk as GenerateContentResponse;
        fullModelText += c.text || '';
        
        setSessions(prev => prev.map(s => {
          if (s.id === activeSessionId) {
            const newHistory = [...s.history];
            newHistory[newHistory.length - 1] = { role: 'model', text: fullModelText };
            return { ...s, history: newHistory };
          }
          return s;
        }));
      }

      const finalSession = updatedSessions.find(s => s.id === activeSessionId)!;
      finalSession.history = [...finalSession.history, { role: 'model', text: fullModelText }];
      await db.saveChatSession(userId, finalSession);

    } catch (e) {
      console.error(e);
      const errorMsg: ChatMessage = { role: 'model', text: "Service temporary unavailability. Verify your connection protocol." };
      setSessions(prev => prev.map(s => {
        if (s.id === activeSessionId) {
          return { ...s, history: [...s.history, errorMsg] };
        }
        return s;
      }));
    } finally {
      setIsTyping(false);
    }
  };

  const deleteSession = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSessions(prev => prev.filter(s => s.id !== id));
    if (currentSessionId === id) {
      setCurrentSessionId(null);
    }
    await db.deleteChatSession(userId, id);
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64data = reader.result as string;
        const data = base64data.split(',')[1];
        setSelectedImage({ data, mimeType: file.type });
        setIsAttachmentMenuOpen(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const ActionChip = ({ icon, label, onClick }: { icon: string, label: string, onClick: () => void }) => (
    <button 
      onClick={onClick}
      className="flex items-center gap-4 px-8 py-5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-[1.75rem] text-slate-800 dark:text-slate-100 text-base transition-all w-fit professional-shadow border border-slate-100 dark:border-slate-800 group"
    >
      <span className="text-2xl group-hover:scale-125 transition-transform duration-300">{icon}</span>
      <span className="font-bold tracking-tight">{label}</span>
    </button>
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#fbfcfe] dark:bg-slate-950 transition-all relative font-sans">
      
      {/* SIDEBAR BACKDROP */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/10 dark:bg-black/40 backdrop-blur-md z-[100]"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR DRAWER */}
      <aside className={`fixed inset-y-0 left-0 z-[110] transition-all duration-500 overflow-hidden flex flex-col bg-white dark:bg-slate-900 border-r border-slate-100 dark:border-white/5 ${isSidebarOpen ? 'w-80 shadow-[20px_0_60px_rgba(0,0,0,0.05)]' : 'w-0'}`}>
        <div className="p-8 border-b border-slate-50 dark:border-white/5 flex items-center justify-between">
          <h3 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em]">Intelligence History</h3>
          <button onClick={() => createNewSession()} className="p-2.5 text-indigo-600 dark:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-2xl transition-all">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" /></svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2 no-scrollbar">
          {sessions.length === 0 && (
            <div className="py-20 text-center opacity-20">
              <p className="text-[9px] font-black uppercase tracking-widest">Repository Empty</p>
            </div>
          )}
          {sessions.map(s => (
            <div key={s.id} className="group relative">
              <button
                onClick={() => {
                  setCurrentSessionId(s.id);
                  setSelectedNoteId(s.noteId || '');
                  setIsSidebarOpen(false);
                }}
                className={`w-full text-left p-5 rounded-[1.25rem] transition-all truncate text-sm flex items-center gap-4 ${
                  currentSessionId === s.id 
                  ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800/40' 
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${currentSessionId === s.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                </div>
                <span className="truncate font-bold tracking-tight">{s.title}</span>
              </button>
              <button 
                onClick={(e) => deleteSession(e, s.id)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          ))}
        </div>
      </aside>

      {/* MAIN CHAT INTERFACE */}
      <div className="flex-1 flex flex-col relative overflow-hidden h-full">
        
        {/* HEADER */}
        <header className="px-8 py-5 flex items-center justify-between z-50 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-b border-slate-50 dark:border-white/5">
          <div className="flex items-center gap-6">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2.5 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-2xl transition-all">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">Ivy AI</h1>
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
              </div>
              <select 
                value={selectedNoteId}
                onChange={async (e) => {
                  const val = e.target.value;
                  setSelectedNoteId(val);
                  if (currentSessionId) {
                    setSessions(prev => prev.map(s => s.id === currentSessionId ? { ...s, noteId: val || undefined } : s));
                    const current = sessions.find(s => s.id === currentSessionId);
                    if (current) {
                      await db.saveChatSession(userId, { ...current, noteId: val || undefined });
                    }
                  }
                }}
                className="text-[10px] font-black text-slate-400 dark:text-slate-600 bg-transparent outline-none border-none cursor-pointer hover:text-indigo-600 transition-colors uppercase tracking-[0.2em] mt-1"
              >
                <option value="">Global Awareness</option>
                {notes.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
              </select>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsLiveOpen(true)}
              className="hidden md:flex items-center gap-3 px-6 py-3 bg-indigo-600 text-white rounded-[1.25rem] font-black text-[10px] uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-600/20"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
              Voice Session
            </button>
            <button 
              onClick={onOpenSettings}
              className="p-3 bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-500 rounded-2xl hover:bg-indigo-600 hover:text-white transition-all border border-slate-100 dark:border-white/5"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
            </button>
          </div>
        </header>

        {/* CHAT MESSAGES */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto no-scrollbar px-6 md:px-12 pt-10 pb-80">
          {!currentSession || currentSession.history.length === 0 ? (
            <div className="max-w-3xl mx-auto pt-12 md:pt-24 animate-in fade-in duration-1000">
              <div className="space-y-4 mb-16">
                <h2 className="text-4xl md:text-5xl font-light text-slate-300 dark:text-slate-600 leading-none">Establish Link,</h2>
                <h1 className="text-5xl md:text-7xl font-black text-slate-900 dark:text-white tracking-tighter leading-none">Define Study Goal.</h1>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ActionChip icon="💡" label="Explain Core Principles" onClick={() => handleSend("Can you distill the absolute core principles from these notes?")} />
                <ActionChip icon="📝" label="Simulate Examination" onClick={() => handleSend("Initiate a high-difficulty practice exam based on this asset.")} />
                <ActionChip icon="🔍" label="Analyze Weak Nodes" onClick={() => handleSend("Based on these notes, what concepts are most likely to be tested?")} />
                <ActionChip icon="📦" label="Modular Summary" onClick={() => handleSend("Break these notes into modular, bulleted study chunks.")} />
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-16 pb-20">
              {currentSession.history.map((m, i) => {
                const isModel = m.role === 'model';
                const isLast = i === currentSession.history.length - 1;
                const isStreaming = isLast && isTyping && isModel;

                return (
                  <div key={i} className={`flex gap-6 md:gap-8 items-start animate-in slide-in-from-bottom-2 duration-500`}>
                    <div className={`w-10 h-10 md:w-12 md:h-12 rounded-2xl flex items-center justify-center shrink-0 mt-1 shadow-sm border ${
                      isModel 
                        ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border-slate-50 dark:border-white/5' 
                        : 'bg-slate-900 dark:bg-indigo-600 text-white border-transparent'
                    }`}>
                      {isModel ? <LogoIcon className="w-6 h-6" /> : <span className="text-xs font-black uppercase">{user?.name?.[0]}</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      {m.image && (
                        <div className="mb-6 rounded-[2rem] overflow-hidden border border-slate-100 dark:border-white/5 max-w-sm professional-shadow">
                          <img src={`data:${m.image.mimeType};base64,${m.image.data}`} alt="Asset input" className="w-full h-auto" />
                        </div>
                      )}
                      {isModel && m.text === '' ? (
                        <div className="flex gap-2 items-center h-12 px-6 bg-slate-50 dark:bg-slate-900/40 w-fit rounded-2xl border border-slate-100 dark:border-white/5">
                          <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></div>
                          <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse [animation-delay:0.2s]"></div>
                          <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse [animation-delay:0.4s]"></div>
                        </div>
                      ) : (
                        <div className={`text-lg md:text-xl leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-medium tracking-tight ${isStreaming ? 'shimmer-text' : ''}`}>
                          {m.text}
                          {isStreaming && (
                            <span className="inline-block w-2 h-6 ml-2 bg-indigo-500 rounded-full animate-pulse align-middle" />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* INPUT AREA */}
        <div className={`fixed left-0 right-0 px-6 z-[80] transition-all duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${isNavExpanded ? 'bottom-32 md:bottom-12' : 'bottom-12 md:bottom-12'}`}>
          <div className="max-w-3xl mx-auto relative">
            
            {selectedImage && (
              <div className="mb-6 ml-4 animate-in slide-in-from-bottom-6 duration-500">
                <div className="relative inline-block group">
                  <div className="w-24 h-24 rounded-[1.5rem] overflow-hidden border-2 border-indigo-500 professional-shadow">
                    <img src={`data:${selectedImage.mimeType};base64,${selectedImage.data}`} className="w-full h-full object-cover" />
                  </div>
                  <button 
                    onClick={() => setSelectedImage(null)}
                    className="absolute -top-3 -right-3 bg-rose-600 text-white w-8 h-8 rounded-full flex items-center justify-center shadow-xl hover:scale-110 transition-transform border-2 border-white dark:border-slate-900"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              </div>
            )}

            <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleImageFile} />
            <input type="file" accept="image/*" capture="environment" ref={cameraInputRef} className="hidden" onChange={handleImageFile} />

            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-3 flex items-center gap-2 professional-shadow border border-slate-50 dark:border-white/5 relative">
              
              <div className="relative">
                <button 
                  onClick={() => setIsAttachmentMenuOpen(!isAttachmentMenuOpen)} 
                  className={`p-4 rounded-[1.5rem] transition-all shrink-0 ${isAttachmentMenuOpen ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-indigo-600'}`} 
                >
                  <svg className={`w-6 h-6 transition-transform duration-500 ${isAttachmentMenuOpen ? 'rotate-45' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4" /></svg>
                </button>

                {isAttachmentMenuOpen && (
                  <div className="absolute bottom-full left-0 mb-6 bg-white dark:bg-slate-800 rounded-[2rem] p-3 professional-shadow border border-slate-50 dark:border-white/5 animate-in slide-in-from-bottom-4 duration-500 flex flex-col gap-1 min-w-[200px]">
                    <button 
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-2xl transition-all"
                    >
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 flex items-center justify-center">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-300">Optical Scan</span>
                    </button>
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-2xl transition-all"
                    >
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-300">Asset Gallery</span>
                    </button>
                  </div>
                )}
              </div>
              
              <textarea 
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Query Ivy AI..."
                className="flex-1 bg-transparent border-none outline-none text-slate-900 dark:text-white px-4 py-4 text-lg font-medium placeholder:text-slate-300 dark:placeholder:text-slate-600 resize-none max-h-48 overflow-y-auto no-scrollbar"
              />

              <div className="flex items-center gap-2 pr-2">
                <button 
                  onClick={() => setIsLiveOpen(true)}
                  className="p-4 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-[1.5rem] transition-all shrink-0"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                </button>
                
                <button 
                  onClick={() => handleSend()}
                  disabled={(!input.trim() && !selectedImage) || isTyping}
                  className={`p-4 rounded-[1.5rem] transition-all shrink-0 ${input.trim() || selectedImage ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20' : 'bg-slate-50 dark:bg-slate-800 text-slate-200 dark:text-slate-700'}`}
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 12h14M12 5l7 7-7 7" /></svg>
                </button>
              </div>
            </div>
            <div className="flex justify-center mt-6">
              <span className="text-[9px] font-black text-slate-300 dark:text-slate-600 uppercase tracking-[0.5em]">Ivy Forensic Link • 1024-bit Precision</span>
            </div>
          </div>
        </div>

      </div>

      {isLiveOpen && (
        <LiveAudioChat 
          onClose={() => setIsLiveOpen(false)} 
          contextNote={selectedNote}
        />
      )}

      <style>{`
        .shimmer-text {
          animation: shimmer 2s infinite linear;
          background: linear-gradient(to right, currentColor 0%, currentColor 40%, rgba(99, 102, 241, 0.4) 50%, currentColor 60%, currentColor 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
        }
        @keyframes shimmer {
          to { background-position: 200% center; }
        }
      `}</style>
    </div>
  );
};
