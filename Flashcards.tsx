
import React, { useState, useEffect, useRef } from 'react';
import { Flashcard, Note, FlashcardDeck } from '../types';
import { generateFlashcards, identifyTopics } from '../services/geminiService';

interface Props {
  notes: Note[];
  onComplete: (points: number, noteId: string) => void;
  onSaveDeck: (deck: FlashcardDeck) => void;
  savedDecks: FlashcardDeck[];
  quickStart?: { deck?: FlashcardDeck };
}

export const Flashcards: React.FC<Props> = ({ notes, onComplete, onSaveDeck, savedDecks, quickStart }) => {
  const [selectedNoteId, setSelectedNoteId] = useState<string>(quickStart?.deck?.noteId || notes[0]?.id || '');
  const [topics, setTopics] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>(quickStart?.deck?.topic || '');
  const [isIdentifyingTopics, setIsIdentifyingTopics] = useState(false);
  const [numCards, setNumCards] = useState(10);
  
  const [cards, setCards] = useState<Flashcard[]>(quickStart?.deck?.cards || []);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sessionResults, setSessionResults] = useState<{ mastered: number, review: number }>({ mastered: 0, review: 0 });
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [deckTitle, setDeckTitle] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Synchronize topics when a source is selected if it has pre-calculated ones
  useEffect(() => {
    const note = notes.find(n => n.id === selectedNoteId);
    if (note?.suggestedTopics && note.suggestedTopics.length > 0) {
      setTopics(note.suggestedTopics);
    } else {
      setTopics([]);
    }
  }, [selectedNoteId, notes]);

  const handleIdentifyTopics = async () => {
    if (quickStart?.deck) return;

    const note = notes.find(n => n.id === selectedNoteId);
    if (!note) return;
    
    setIsIdentifyingTopics(true);
    setSelectedTopic('');
    
    try {
      const foundTopics = await identifyTopics(note.content);
      setTopics(foundTopics);
    } catch (e) {
      console.error("Failed to identify topics", e);
    } finally {
      setIsIdentifyingTopics(false);
    }
  };

  const startStudying = async () => {
    const note = notes.find(n => n.id === selectedNoteId);
    if (!note) return;
    setLoading(true);
    setSessionResults({ mastered: 0, review: 0 });
    try {
      const f = await generateFlashcards(note.content, selectedTopic || undefined, numCards);
      setCards(f);
      setCurrentIdx(0);
      setIsFlipped(false);
      setDeckTitle(`${note.title} - ${selectedTopic || 'Full Overview'}`);
    } catch (e) {
      alert("Failed to generate cards.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDeck = () => {
    if (!deckTitle.trim()) return;
    const newDeck: FlashcardDeck = {
      id: Math.random().toString(36).substr(2, 9),
      title: deckTitle.trim(),
      noteId: selectedNoteId,
      topic: selectedTopic,
      cards: cards,
      timestamp: Date.now()
    };
    
    onSaveDeck(newDeck);
    setShowSavePrompt(false);
  };

  const handleNext = (mastered: boolean) => {
    if (mastered) {
      setSessionResults(prev => ({ ...prev, mastered: prev.mastered + 1 }));
    } else {
      setSessionResults(prev => ({ ...prev, review: prev.review + 1 }));
    }

    if (currentIdx === cards.length - 1) {
      const total = cards.length;
      const accuracy = (sessionResults.mastered + (mastered ? 1 : 0)) / total;
      const points = Math.round(accuracy * 50) + 20;
      onComplete(points, selectedNoteId);
      
      if (!quickStart?.deck) {
        setShowSavePrompt(true);
      } else {
        setCards([]);
      }
    } else {
      setCurrentIdx(i => i + 1);
      setIsFlipped(false);
    }
  };

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  const exportAsImage = (card: Flashcard, isBack: boolean = false) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set high-res dimensions (Postcard size-ish)
    canvas.width = 1200;
    canvas.height = 800;

    // Background Gradient
    const gradient = ctx.createLinearGradient(0, 0, 1200, 800);
    if (isBack) {
      gradient.addColorStop(0, '#4f46e5');
      gradient.addColorStop(1, '#4338ca');
    } else {
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(1, '#f8fafc');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1200, 800);

    // Rounded Corners Simulation (Clip)
    ctx.beginPath();
    ctx.roundRect(40, 40, 1120, 720, 40);
    ctx.strokeStyle = isBack ? 'rgba(255,255,255,0.1)' : 'rgba(79,70,229,0.1)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Text Setup
    ctx.fillStyle = isBack ? '#ffffff' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Label
    ctx.font = 'black 24px Inter, sans-serif';
    ctx.fillStyle = isBack ? 'rgba(255,255,255,0.5)' : '#6366f1';
    ctx.fillText(isBack ? 'ANSWER' : 'PROMPT', 600, 120);

    // Main Content
    ctx.fillStyle = isBack ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 48px Inter, sans-serif';
    
    // Multi-line wrap
    const words = (isBack ? card.back : card.front).split(' ');
    let line = '';
    let y = 400;
    const maxWidth = 1000;
    const lineHeight = 60;

    for (let n = 0; n < words.length; n++) {
      let testLine = line + words[n] + ' ';
      let metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        ctx.fillText(line, 600, y);
        line = words[n] + ' ';
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, 600, y);

    // Branding
    ctx.font = 'black 18px Inter, sans-serif';
    ctx.fillStyle = isBack ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.1)';
    ctx.fillText('ELITE STUDY AI • SYSTEM EXPORT', 600, 720);

    // Download
    const link = document.createElement('a');
    link.download = `Flashcard_${isBack ? 'Back' : 'Front'}_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const exportEntireDeck = () => {
    cards.forEach((card, i) => {
      setTimeout(() => {
        exportAsImage(card, false);
        setTimeout(() => exportAsImage(card, true), 200);
      }, i * 600);
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="relative w-20 h-20 mb-8">
           <div className="absolute inset-0 border-4 border-indigo-100 dark:border-indigo-900 rounded-2xl"></div>
           <div className="absolute inset-0 border-4 border-indigo-600 dark:border-indigo-400 border-t-transparent rounded-2xl animate-spin"></div>
        </div>
        <h3 className="text-xl font-black text-slate-800 dark:text-slate-100 mb-2 transition-colors">Curating Your Knowledge</h3>
        <p className="text-slate-500 dark:text-slate-400 max-w-xs mx-auto text-sm transition-colors">Ivy is synthesizing your notes into the most effective recall bits...</p>
      </div>
    );
  }

  if (showSavePrompt) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 p-10 rounded-[3rem] shadow-xl border border-slate-100 dark:border-slate-800 text-center animate-in zoom-in-95 duration-500 transition-colors">
        <div className="text-5xl mb-6">💾</div>
        <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2 uppercase tracking-tight">Save this Deck?</h3>
        <p className="text-slate-500 dark:text-slate-400 mb-8 font-medium">Add this deck to your library to study it again or export it for printing.</p>
        
        <input 
          type="text" 
          value={deckTitle}
          onChange={(e) => setDeckTitle(e.target.value)}
          placeholder="Enter deck name..."
          className="w-full px-6 py-4 rounded-2xl border-2 border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-950 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none font-bold mb-6 text-center transition-all"
        />

        <div className="flex flex-col gap-4">
          <button 
            onClick={handleSaveDeck}
            className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg shadow-indigo-100 dark:shadow-none"
          >
            Save to Library
          </button>
          
          <button 
            onClick={exportEntireDeck}
            className="w-full bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-slate-200 transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            Export All for Printing
          </button>

          <button 
            onClick={() => { setCards([]); }}
            className="w-full py-4 text-slate-400 dark:text-slate-500 font-black uppercase tracking-widest text-xs hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          >
            Skip and Return
          </button>
        </div>
      </div>
    );
  }

  if (cards.length > 0) {
    return (
      <div className="max-w-2xl mx-auto space-y-8 pb-20">
        <div className="flex items-center justify-between px-4">
          <button 
            onClick={() => { setCards([]); setSessionResults({ mastered: 0, review: 0 }); }}
            className="flex items-center gap-2 text-slate-400 dark:text-slate-500 hover:text-rose-500 font-black text-[10px] uppercase tracking-widest transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" /></svg>
            Abort Session
          </button>
          <div className="flex items-center gap-4">
             <button 
               onClick={(e) => { e.stopPropagation(); exportAsImage(cards[currentIdx], isFlipped); }}
               className="p-2.5 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 rounded-xl border border-slate-100 dark:border-white/5 shadow-sm hover:scale-110 active:scale-95 transition-all mr-2"
               title="Export as Image"
             >
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><circle cx="12" cy="13" r="3" strokeWidth="3" /></svg>
             </button>
             <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-2"></div>
             <span className="text-indigo-600 dark:text-indigo-400 font-black text-xs tracking-tighter">{currentIdx + 1} of {cards.length}</span>
          </div>
        </div>

        <div className="relative w-full aspect-[4/3] md:aspect-[3/2] perspective cursor-pointer group" onClick={handleFlip}>
          <div className={`relative w-full h-full transition-all duration-700 preserve-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
            <div className="absolute inset-0 bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center p-12 text-center backface-hidden ring-1 ring-slate-50 dark:ring-slate-800 transition-colors">
              <div className="absolute top-8 left-8 text-[10px] font-black text-indigo-400 dark:text-indigo-500 uppercase tracking-[0.2em]">Prompt</div>
              <h3 className="text-2xl md:text-3xl font-black text-slate-800 dark:text-slate-100 leading-tight">
                {cards[currentIdx].front}
              </h3>
              <div className="absolute bottom-10 flex flex-col items-center gap-2">
                 <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 bg-indigo-100 dark:bg-indigo-900 rounded-full group-hover:bg-indigo-300 dark:group-hover:bg-indigo-600 transition-colors"></div>
                    <div className="w-1.5 h-1.5 bg-indigo-100 dark:bg-indigo-900 rounded-full group-hover:bg-indigo-300 dark:group-hover:bg-indigo-600 transition-colors delay-75"></div>
                    <div className="w-1.5 h-1.5 bg-indigo-100 dark:bg-indigo-900 rounded-full group-hover:bg-indigo-300 dark:group-hover:bg-indigo-600 transition-colors delay-150"></div>
                 </div>
                 <p className="text-slate-300 dark:text-slate-600 text-[10px] font-black uppercase tracking-widest group-hover:text-indigo-400 dark:group-hover:text-indigo-500 transition-colors">Click to Flip</p>
              </div>
            </div>
            
            <div className="absolute inset-0 bg-indigo-600 dark:bg-indigo-700 rounded-[2.5rem] shadow-2xl flex flex-col items-center justify-center p-12 text-center backface-hidden rotate-y-180 text-white ring-8 ring-indigo-50/10 dark:ring-indigo-950/20 transition-colors">
              <div className="absolute top-8 left-8 text-[10px] font-black text-indigo-200 dark:text-indigo-300 uppercase tracking-[0.2em]">Answer</div>
              <p className="text-xl md:text-2xl leading-relaxed font-bold">
                {cards[currentIdx].back}
              </p>
            </div>
          </div>
        </div>

        {isFlipped ? (
          <div className="flex justify-between gap-6 animate-in slide-in-from-bottom-4 duration-500">
            <button 
              onClick={(e) => { e.stopPropagation(); handleNext(false); }}
              className="flex-1 bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-500 border-2 border-amber-100 dark:border-amber-900/40 py-6 rounded-3xl font-black uppercase tracking-widest hover:bg-amber-50 dark:hover:bg-amber-950/20 transition-all flex flex-col items-center gap-1 shadow-lg shadow-amber-50 dark:shadow-none"
            >
              <span className="text-2xl">⏳</span>
              Review Again
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); handleNext(true); }}
              className="flex-1 bg-emerald-600 dark:bg-emerald-700 text-white py-6 rounded-3xl font-black uppercase tracking-widest hover:bg-emerald-700 dark:hover:bg-emerald-800 transition-all flex flex-col items-center gap-1 shadow-lg shadow-emerald-100 dark:shadow-none"
            >
              <span className="text-2xl">✅</span>
              Got It!
            </button>
          </div>
        ) : (
          <div className="flex justify-center">
             <div className="px-8 py-4 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 text-indigo-600 dark:text-indigo-400 text-xs font-black uppercase tracking-[0.2em] animate-pulse">
                Think deeply then flip...
             </div>
          </div>
        )}

        <style>{`
          .perspective { perspective: 2000px; }
          .preserve-3d { transform-style: preserve-3d; }
          .backface-hidden { backface-visibility: hidden; }
          .rotate-y-180 { transform: rotateY(180deg); }
        `}</style>
      </div>
    );
  }

  const sliderPercentage = ((numCards - 4) / (20 - 4)) * 100;

  return (
    <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 p-8 md:p-12 rounded-[3rem] shadow-sm border border-slate-200 dark:border-slate-800 transition-colors">
      <div className="text-center mb-10">
         <div className="w-20 h-20 bg-rose-50 dark:bg-rose-950/30 rounded-3xl flex items-center justify-center text-4xl mx-auto mb-6 shadow-inner ring-1 ring-rose-100 dark:ring-rose-900/40">🗂️</div>
         <h2 className="text-3xl font-black text-slate-800 dark:text-slate-100 transition-colors uppercase tracking-tighter mb-2">Recall Deck Builder</h2>
         <p className="text-slate-500 dark:text-slate-400 font-medium text-sm transition-colors">Convert complex concepts into bite-sized recall cards.</p>
      </div>

      <div className="space-y-8">
        <div>
          <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase mb-3 tracking-[0.2em]">Select Source</label>
          <select 
            className="w-full px-6 py-4 rounded-2xl border-2 border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-950 focus:ring-4 focus:ring-rose-500/10 dark:focus:ring-rose-900/20 focus:border-rose-500 outline-none font-bold transition-all"
            value={selectedNoteId}
            onChange={(e) => {
              setSelectedNoteId(e.target.value);
              setSelectedTopic('');
            }}
          >
            {notes.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
          </select>
        </div>

        <div>
          <div className="flex justify-between items-center mb-3">
            <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">Focus Sub-Topic</label>
            {!isIdentifyingTopics && !quickStart?.deck && topics.length === 0 && (
              <button 
                onClick={handleIdentifyTopics}
                className="text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-widest hover:underline"
              >
                Get AI Suggestions
              </button>
            )}
          </div>
          {isIdentifyingTopics ? (
            <div className="flex items-center gap-3 py-3 px-6 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border-2 border-slate-100 dark:border-slate-800 transition-colors">
              <div className="w-4 h-4 border-2 border-rose-600 dark:border-rose-400 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Identifying key themes...</span>
            </div>
          ) : topics.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => { setSelectedTopic(''); }}
                className={`px-5 py-2.5 rounded-xl text-[10px] font-black transition-all uppercase tracking-widest border-2 ${
                  selectedTopic === '' 
                    ? 'bg-rose-600 border-rose-600 text-white shadow-lg' 
                    : 'bg-white dark:bg-slate-950 border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:border-rose-200 dark:hover:border-rose-900'
                }`}
              >
                Entire Note
              </button>
              {topics.map((t, idx) => (
                <button 
                  key={idx}
                  onClick={() => { setSelectedTopic(t); }}
                  className={`px-5 py-2.5 rounded-xl text-[10px] font-black transition-all uppercase tracking-widest border-2 ${
                    selectedTopic === t 
                      ? 'bg-rose-600 border-rose-600 text-white shadow-lg' 
                      : 'bg-white dark:bg-slate-950 border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:border-rose-200 dark:hover:border-rose-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
           <div className="flex justify-between items-center mb-3">
              <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">Deck Size</label>
              <span key={numCards} className="text-rose-600 dark:text-rose-400 font-black text-xs animate-pop">{numCards} Cards</span>
           </div>
           <div className="relative h-3 w-full bg-slate-100 dark:bg-slate-800/50 rounded-full shadow-inner transition-colors">
             <div 
               className="absolute top-0 left-0 h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-300 rounded-full shadow-[0_0_12px_rgba(225,29,72,0.4)]"
               style={{ width: `${sliderPercentage}%` }}
             ></div>
             <input 
                type="range" 
                min="4" 
                max="20" 
                step="1"
                value={numCards}
                onChange={(e) => setNumCards(parseInt(e.target.value))}
                className="rose-slider absolute top-0 left-0 w-full h-full appearance-none bg-transparent cursor-pointer z-10"
             />
           </div>
        </div>

        <button 
          onClick={startStudying}
          className="w-full bg-rose-600 text-white py-6 rounded-2xl font-black text-sm uppercase tracking-[0.2em] hover:bg-rose-700 transition-all shadow-xl shadow-rose-100 dark:shadow-none active:scale-95"
        >
          Generate Recall Deck
        </button>
      </div>

      <style>{`
        @keyframes pop {
          0% { transform: scale(1); }
          50% { transform: scale(1.3); }
          100% { transform: scale(1); }
        }
        .animate-pop {
          animation: pop 0.2s ease-out;
          display: inline-block;
        }
        .rose-slider::-webkit-slider-thumb {
          height: 26px;
          width: 26px;
          border-radius: 50%;
          background: #ffffff;
          border: 4px solid #e11d48;
          cursor: pointer;
          -webkit-appearance: none;
          margin-top: 0;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        .rose-slider:active::-webkit-slider-thumb {
          transform: scale(1.15);
          box-shadow: 0 6px 16px rgba(0,0,0,0.2);
        }
        .dark .rose-slider::-webkit-slider-thumb {
          background: #450a0a;
          border-color: #f43f5e;
        }
      `}</style>
    </div>
  );
};
