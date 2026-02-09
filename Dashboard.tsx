
import React, { useState } from 'react';
import { Note, AppView, UserStats } from '../types';

interface Props {
  notes: Note[];
  stats: UserStats;
  onNavigate: (view: AppView) => void;
  onDeleteNote: (id: string) => void;
  onRenameNote: (id: string, newTitle: string) => void;
}

export const Dashboard: React.FC<Props> = ({ notes, stats, onNavigate, onDeleteNote, onRenameNote }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredNotes = notes.filter(n => 
    n.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto space-y-12 pb-32">
      {/* COMMAND CENTER HEADER */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-8 animate-in fade-in slide-in-from-top-4 duration-1000">
        <div className="space-y-4 px-2">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-full text-[9px] font-black uppercase tracking-[0.2em] border border-indigo-100 dark:border-indigo-800/40">Secure Repository</span>
          </div>
          <h2 className="text-5xl md:text-6xl font-black text-slate-900 dark:text-white tracking-tighter leading-none">Command <span className="text-indigo-600">Center</span></h2>
          <p className="text-lg font-medium text-slate-400 dark:text-slate-500 max-w-lg leading-relaxed">
            Your vault holds <span className="text-slate-900 dark:text-white font-black underline decoration-indigo-500/30">{notes.length} knowledge nodes</span>.
          </p>
        </div>
        
        <div className="flex items-center gap-4 px-2">
          <div className="px-8 py-6 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-white/5 professional-shadow flex flex-col justify-center gap-1 min-w-[140px] group transition-all hover:translate-y-[-4px]">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Streak</p>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter">{stats.streak}d</span>
              <span className="text-xl group-hover:animate-bounce">🔥</span>
            </div>
          </div>
          <div className="px-8 py-6 bg-indigo-600 rounded-[2.5rem] shadow-2xl shadow-indigo-600/30 flex flex-col justify-center gap-1 text-white min-w-[140px] group transition-all hover:translate-y-[-4px]">
            <p className="text-[9px] font-black text-indigo-100/60 uppercase tracking-widest leading-none">Level</p>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black tracking-tighter">{stats.level}</span>
              <span className="text-xl group-hover:scale-125 transition-transform">💎</span>
            </div>
          </div>
        </div>
      </section>

      {/* PRIMARY OPERATIONS GRID */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6 animate-in fade-in duration-1000 [animation-delay:200ms] px-2">
        {/* Optimized Ingest Action Card */}
        <div 
          onClick={() => onNavigate(AppView.UPLOAD)}
          className="md:col-span-12 group relative overflow-hidden bg-slate-900 dark:bg-slate-900/60 rounded-[3rem] p-6 md:p-8 cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] border border-white/10 professional-shadow flex flex-col md:flex-row items-center justify-between gap-8"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 group-hover:bg-indigo-500/20 transition-all duration-700"></div>
          
          <div className="relative z-10 flex items-center gap-6 md:gap-10 w-full md:w-auto">
            <div className="w-20 h-20 bg-indigo-600 rounded-[2rem] flex items-center justify-center text-white shadow-2xl shadow-indigo-600/40 group-hover:scale-110 transition-transform duration-500 shrink-0">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4" /></svg>
            </div>
            <div className="space-y-1">
              <h3 className="text-3xl md:text-4xl font-black text-white tracking-tighter leading-none uppercase">Ingest Assets</h3>
              <p className="text-indigo-200/50 text-sm font-medium tracking-tight max-w-sm">Sync PDF docs, YouTube lectures, or recorded audio into interactive nodes.</p>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-4 bg-white/10 hover:bg-white/20 transition-colors px-10 py-5 rounded-[1.75rem] text-white text-[11px] font-black uppercase tracking-[0.3em] border border-white/5 w-full md:w-auto justify-center">
             <span>Initialize Feed</span>
             <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
          </div>
        </div>

        {/* Adaptive Quiz */}
        <div 
          onClick={() => notes.length > 0 && onNavigate(AppView.QUIZ)}
          className={`md:col-span-6 group relative overflow-hidden bg-white dark:bg-slate-900 rounded-[3rem] p-10 md:p-12 cursor-pointer professional-shadow border border-slate-100 dark:border-white/5 transition-all hover:scale-[1.02] active:scale-[0.98] flex flex-col justify-between min-h-[300px] ${notes.length === 0 ? 'opacity-40 grayscale pointer-events-none' : ''}`}
        >
          <div className="space-y-8">
            <div className="w-16 h-16 bg-amber-50 dark:bg-amber-950/20 text-amber-500 rounded-[1.5rem] flex items-center justify-center text-4xl border border-amber-100/50 dark:border-amber-900/30 group-hover:rotate-12 transition-transform duration-500 shadow-sm">🎯</div>
            <div className="space-y-2">
              <h3 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter leading-none uppercase">Challenge</h3>
              <p className="text-slate-400 text-sm font-medium leading-relaxed">Adaptive testing to find and eliminate knowledge gaps.</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-slate-400 group-hover:text-amber-500 transition-colors text-[10px] font-black uppercase tracking-[0.4em]">
             <span>Start Protocol</span>
             <svg className="w-4 h-4 group-hover:translate-x-2 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M9 5l7 7-7 7" /></svg>
          </div>
        </div>

        {/* Flashcards */}
        <div 
          onClick={() => notes.length > 0 && onNavigate(AppView.FLASHCARDS)}
          className={`md:col-span-6 group relative overflow-hidden bg-white dark:bg-slate-900 rounded-[3rem] p-10 md:p-12 cursor-pointer professional-shadow border border-slate-100 dark:border-white/5 transition-all hover:scale-[1.02] active:scale-[0.98] flex flex-col justify-between min-h-[300px] ${notes.length === 0 ? 'opacity-40 grayscale pointer-events-none' : ''}`}
        >
          <div className="space-y-8">
            <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-500 rounded-[1.5rem] flex items-center justify-center text-4xl border border-emerald-100/50 dark:border-emerald-900/30 group-hover:scale-110 transition-transform duration-500 shadow-sm">🗂️</div>
            <div className="space-y-2">
              <h3 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter leading-none uppercase">Flashcards</h3>
              <p className="text-slate-400 text-sm font-medium leading-relaxed">Active recall mechanics to optimize long-term memory.</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-slate-400 group-hover:text-emerald-500 transition-colors text-[10px] font-black uppercase tracking-[0.4em]">
             <span>Review Decks</span>
             <svg className="w-4 h-4 group-hover:translate-x-2 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M9 5l7 7-7 7" /></svg>
          </div>
        </div>
      </section>

      {/* ASSET REPOSITORY */}
      <section className="space-y-10 animate-in fade-in duration-1000 [animation-delay:400ms] px-2">
        <div className="flex flex-col sm:flex-row justify-between items-end gap-6 px-4">
          <div className="space-y-2">
            <h3 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter uppercase">Vault Repository</h3>
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-600 uppercase tracking-[0.5em]">Index of Verified Study Assets</p>
          </div>
          
          <div className="relative w-full sm:w-80 group">
            <input 
              type="text" 
              placeholder="Search vault..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-6 py-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/5 rounded-2xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-8 focus:ring-indigo-500/5 focus:border-indigo-500 transition-all professional-shadow"
            />
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
        </div>

        {filteredNotes.length === 0 ? (
          <div className="bg-slate-50 dark:bg-slate-900/20 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-24 text-center transition-colors">
             <div className="w-20 h-20 bg-white dark:bg-slate-950 rounded-[1.5rem] flex items-center justify-center text-4xl mx-auto mb-6 opacity-30 border dark:border-slate-800 shadow-inner">🗄️</div>
             <h4 className="text-xl font-black text-slate-400 uppercase tracking-tighter">Repository Empty</h4>
             <p className="text-slate-400 text-[10px] mt-2 uppercase font-bold tracking-[0.2em]">Awaiting first asset ingestion</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredNotes.map(note => (
              <div key={note.id} className="group bg-white dark:bg-slate-900 p-10 rounded-[3rem] border border-slate-50 dark:border-white/5 professional-shadow hover:border-indigo-500/20 transition-all flex flex-col justify-between h-full relative overflow-hidden">
                <div>
                  <div className="flex items-start justify-between gap-6 mb-10">
                    <div className="flex items-center gap-5 min-w-0">
                      <div className={`w-14 h-14 rounded-[1.25rem] flex items-center justify-center text-2xl shrink-0 border border-slate-100 dark:border-slate-800 shadow-inner transition-transform group-hover:scale-110 duration-500 ${
                        note.sourceType === 'youtube' ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-500' : 
                        note.sourceType === 'pdf' ? 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-500' :
                        'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500'
                      }`}>
                        {note.sourceType === 'youtube' ? '🎬' : note.sourceType === 'pdf' ? '📄' : note.sourceType === 'recorded' ? '🎙️' : '✍️'}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-black text-slate-900 dark:text-white text-xl tracking-tighter truncate leading-none group-hover:text-indigo-600 transition-colors">{note.title}</h4>
                        <p className="text-[9px] font-black text-slate-400 dark:text-slate-600 uppercase tracking-[0.2em] mt-2">{note.sourceType} asset</p>
                      </div>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); onDeleteNote(note.id); }} className="p-3 text-slate-200 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-2xl transition-all opacity-0 group-hover:opacity-100">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1-1v3M4 7h16" /></svg>
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Mastery Level</span>
                      <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">{note.mastery}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-50 dark:bg-slate-950 rounded-full overflow-hidden border border-slate-100 dark:border-white/5">
                      <div className="h-full bg-indigo-600 transition-all duration-1000" style={{ width: `${note.mastery}%` }}></div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 mt-10">
                  <button onClick={() => onNavigate(AppView.CHAT)} className="flex-1 bg-slate-950 dark:bg-indigo-600 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-xl">Review</button>
                  <button onClick={() => onNavigate(AppView.QUIZ)} className="flex-1 bg-white dark:bg-slate-800 text-slate-900 dark:text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:border-indigo-500 hover:text-indigo-600 transition-all border border-slate-100 dark:border-slate-700">Test</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
