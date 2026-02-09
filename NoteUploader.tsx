
import React, { useState, useRef } from 'react';
import { processYouTubeVideo } from '../services/geminiService';
import { LectureRecorder } from './LectureRecorder';

interface Props {
  onUpload: (note: any) => void;
}

export const NoteUploader: React.FC<Props> = ({ onUpload }) => {
  const [activeTab, setActiveTab] = useState<'manual' | 'youtube' | 'record' | 'pdf'>('pdf');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleManualSubmit = () => {
    if (!title || !content) return;
    onUpload({ id: Math.random().toString(36).substr(2, 9), title, content, timestamp: Date.now(), mastery: 0, sourceType: 'text' });
  };

  const handleYoutubeSubmit = async () => {
    if (!youtubeUrl) return;
    setLoading(true);
    try {
      const result = await processYouTubeVideo(youtubeUrl);
      onUpload({ ...result, id: Math.random().toString(36).substr(2, 9), timestamp: Date.now(), mastery: 0, sourceType: 'youtube' });
    } catch (e) {
      alert("Failed to process video.");
    } finally {
      setLoading(false);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setLoading(true);

    try {
      const arrayBuffer = await file.arrayBuffer();
      // @ts-ignore
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let text = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map((item: any) => item.str).join(' ') + '\n';
      }
      
      onUpload({ 
        id: Math.random().toString(36).substr(2, 9), 
        title: file.name.replace('.pdf', ''), 
        content: text, 
        timestamp: Date.now(), 
        mastery: 0, 
        sourceType: 'pdf' 
      });
    } catch (err) {
      console.error(err);
      alert("Failed to extract text from PDF.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      
      {/* REFINED PILL TABS */}
      <div className="max-w-lg mx-auto bg-slate-100 dark:bg-slate-900/50 p-1.5 rounded-[2.5rem] flex gap-1 border border-slate-200/50 dark:border-white/5 professional-shadow">
        {(['pdf', 'youtube', 'record', 'manual'] as const).map(tab => (
          <button 
            key={tab} onClick={() => setActiveTab(tab)}
            className={`flex-1 py-4 rounded-[2rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-500 relative overflow-hidden group ${
              activeTab === tab 
                ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-xl' 
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
            }`}
          >
            {tab === 'pdf' ? 'PDF' : tab === 'manual' ? 'Text' : tab === 'youtube' ? 'Video' : 'Live'}
            {activeTab === tab && (
               <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent pointer-events-none" />
            )}
          </button>
        ))}
      </div>

      {/* PRIMARY CONTENT CARD */}
      <div className="bg-white dark:bg-slate-900 rounded-[4rem] border border-slate-100 dark:border-white/5 professional-shadow p-12 min-h-[500px] flex flex-col justify-center overflow-hidden relative">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

        {loading ? (
          <div className="py-24 text-center space-y-8 animate-in zoom-in-95">
            <div className="relative w-24 h-24 mx-auto">
              <div className="absolute inset-0 border-4 border-indigo-100 dark:border-indigo-900/30 rounded-[2rem]"></div>
              <div className="absolute inset-0 border-4 border-indigo-600 dark:border-indigo-500 border-t-transparent rounded-[2rem] animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center text-4xl">🧬</div>
            </div>
            <div className="space-y-3">
              <p className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">Analyzing</p>
              <p className="text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-[0.4em] animate-pulse">Extracting Knowledge Components...</p>
            </div>
          </div>
        ) : activeTab === 'pdf' ? (
          <div className="space-y-12 text-center animate-in fade-in duration-700">
            <div className="space-y-6">
              <div className="w-28 h-28 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 rounded-[2.5rem] flex items-center justify-center mx-auto shadow-inner border border-indigo-100 dark:border-indigo-900/40">
                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
              </div>
              <div className="space-y-2">
                <h3 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">PDF Ingestion</h3>
                <p className="text-slate-400 text-sm font-medium max-w-xs mx-auto leading-relaxed">Upload documents to convert static notes into interactive intelligence.</p>
              </div>
            </div>

            <input type="file" accept=".pdf" ref={fileInputRef} className="hidden" onChange={handlePdfUpload} />
            
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-7 bg-indigo-600 text-white rounded-[2.25rem] font-black uppercase tracking-[0.4em] text-xs shadow-[0_20px_40px_rgba(79,70,229,0.3)] hover:bg-indigo-700 active:scale-[0.98] transition-all border border-indigo-500/20"
            >
              Select Document
            </button>
          </div>
        ) : activeTab === 'manual' ? (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="text-center mb-10">
              <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 rounded-3xl flex items-center justify-center text-4xl mx-auto mb-5 border border-emerald-100 dark:border-emerald-800/40 shadow-inner">✍️</div>
              <h3 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">Text Entry</h3>
              <p className="text-slate-400 text-sm font-medium mt-1">Direct archival into the knowledge vault.</p>
            </div>
            <input 
              type="text" placeholder="Subject Identifier" value={title} onChange={(e) => setTitle(e.target.value)}
              className="w-full px-8 py-5 rounded-2xl border border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-slate-950/50 text-slate-900 dark:text-white outline-none focus:ring-8 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all font-black placeholder:text-slate-300"
            />
            <textarea 
              rows={6} placeholder="Paste raw intelligence components..." value={content} onChange={(e) => setContent(e.target.value)}
              className="w-full px-8 py-5 rounded-3xl border border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-slate-950/50 text-slate-900 dark:text-white outline-none focus:ring-8 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all font-medium resize-none leading-relaxed placeholder:text-slate-300"
            />
            <button onClick={handleManualSubmit} className="w-full py-6 bg-emerald-600 text-white rounded-[2rem] font-black uppercase tracking-[0.3em] text-xs shadow-2xl shadow-emerald-600/20 hover:bg-emerald-700 active:scale-[0.98] transition-all">Archive Intelligence</button>
          </div>
        ) : activeTab === 'youtube' ? (
          <div className="space-y-12 text-center animate-in fade-in duration-700">
            <div className="space-y-6">
              <div className="w-28 h-28 bg-rose-50 dark:bg-rose-950/40 text-rose-500 rounded-[2.5rem] flex items-center justify-center mx-auto shadow-inner border border-rose-100 dark:border-rose-900/40 relative">
                <div className="absolute inset-0 bg-rose-500/10 rounded-[2.5rem] animate-pulse"></div>
                <svg className="w-14 h-14 relative z-10" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4h-2l2 4H7l-2-4H3v16h18V4h-3z" />
                </svg>
              </div>
              <div className="space-y-2">
                <h3 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">YouTube Synthesis</h3>
                <p className="text-slate-400 text-sm font-medium max-w-xs mx-auto leading-relaxed">Input a media URL to extract structured academic nodes.</p>
              </div>
            </div>
            
            <div className="space-y-6">
              <input 
                type="text" placeholder="https://youtube.com/watch?v=..." value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)}
                className="w-full px-8 py-6 rounded-[2rem] border border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:ring-12 focus:ring-rose-500/5 focus:border-rose-500 transition-all font-bold placeholder:text-slate-300"
              />
              <button 
                onClick={handleYoutubeSubmit} 
                className="w-full py-7 bg-rose-600 text-white rounded-[2.25rem] font-black uppercase tracking-[0.4em] text-xs shadow-[0_20px_40px_rgba(225,29,72,0.3)] hover:bg-rose-700 active:scale-[0.98] transition-all border border-rose-500/20"
              >
                Synthesize Protocol
              </button>
            </div>
          </div>
        ) : (
          <LectureRecorder onSave={onUpload} onCancel={() => setActiveTab('pdf')} />
        )}
      </div>

      <div className="flex flex-col items-center gap-4 py-4 opacity-40">
        <div className="flex items-center gap-2">
           <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
           <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em]">Forensic link secure</span>
        </div>
      </div>
    </div>
  );
};
