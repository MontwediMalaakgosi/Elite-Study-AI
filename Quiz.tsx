
import React, { useState, useEffect } from 'react';
import { QuizQuestion, Difficulty, Note, ActiveQuiz } from '../types';
import { generateQuiz, identifyTopics, generateImprovementSummary } from '../services/geminiService';

interface Props {
  notes: Note[];
  activeQuiz: ActiveQuiz | null;
  setActiveQuiz: (quiz: ActiveQuiz | null) => void;
  onComplete: (points: number, noteId: string, total: number, score: number, difficulty: Difficulty, topic?: string) => void;
  quickStart?: { topic?: string, noteId?: string, isRestricted?: boolean };
}

export const Quiz: React.FC<Props> = ({ notes, activeQuiz, setActiveQuiz, onComplete, quickStart }) => {
  const [selectedNoteId, setSelectedNoteId] = useState<string>(activeQuiz?.noteId || quickStart?.noteId || notes[0]?.id || '');
  const [difficulty, setDifficulty] = useState<Difficulty>(activeQuiz?.difficulty || 'Medium');
  const [numQuestions, setNumQuestions] = useState<number>(activeQuiz?.numQuestions || 10);
  const [topics, setTopics] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>(activeQuiz?.topic || quickStart?.topic || '');
  const [customTopic, setCustomTopic] = useState<string>(activeQuiz?.topic || quickStart?.topic || '');
  const [isIdentifyingTopics, setIsIdentifyingTopics] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);

  // Synchronize topics when a note is selected if it has pre-calculated ones
  useEffect(() => {
    const note = notes.find(n => n.id === selectedNoteId);
    if (note?.suggestedTopics && note.suggestedTopics.length > 0) {
      setTopics(note.suggestedTopics);
    } else {
      setTopics([]);
    }
  }, [selectedNoteId, notes]);

  const handleIdentifyTopics = async () => {
    const note = notes.find(n => n.id === selectedNoteId);
    if (!note) return;
    
    setIsIdentifyingTopics(true);
    try {
      const foundTopics = await identifyTopics(note.content);
      setTopics(foundTopics);
    } catch (e) {
      console.error("Failed to identify topics", e);
    } finally {
      setIsIdentifyingTopics(false);
    }
  };

  const startQuiz = async () => {
    const note = notes.find(n => n.id === selectedNoteId);
    if (!note) return;
    setLoading(true);
    
    const finalTopic = customTopic.trim() || selectedTopic;
    
    try {
      const q = await generateQuiz(note.content, difficulty, finalTopic || undefined, numQuestions);
      setActiveQuiz({
        questions: q,
        wrongAnswers: [],
        currentIdx: 0,
        score: 0,
        difficulty,
        noteId: selectedNoteId,
        topic: finalTopic || undefined,
        numQuestions,
        isFinished: false,
        improvementSummary: ''
      });
      setSelectedAnswer(null);
    } catch (e) {
      alert("Failed to generate quiz. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (idx: number) => {
    if (!activeQuiz || selectedAnswer !== null) return;
    setSelectedAnswer(idx);
    
    const currentQ = activeQuiz.questions[activeQuiz.currentIdx];
    const isCorrect = idx === currentQ.correctAnswer;
    
    const updatedQuiz = {
      ...activeQuiz,
      score: isCorrect ? activeQuiz.score + 1 : activeQuiz.score,
      wrongAnswers: isCorrect ? activeQuiz.wrongAnswers : [...activeQuiz.wrongAnswers, {
        question: currentQ.question,
        userAnswer: currentQ.options[idx],
        correctExplanation: currentQ.explanation
      }]
    };
    
    setActiveQuiz(updatedQuiz);
  };

  const nextQuestion = async () => {
    if (!activeQuiz) return;

    if (activeQuiz.currentIdx + 1 < activeQuiz.questions.length) {
      setActiveQuiz({
        ...activeQuiz,
        currentIdx: activeQuiz.currentIdx + 1
      });
      setSelectedAnswer(null);
    } else {
      const bonus = activeQuiz.difficulty === 'Hard' ? 50 : activeQuiz.difficulty === 'Medium' ? 25 : 10;
      const points = (activeQuiz.score / activeQuiz.questions.length) * 100 + bonus;
      
      onComplete(Math.round(points), activeQuiz.noteId, activeQuiz.questions.length, activeQuiz.score, activeQuiz.difficulty, activeQuiz.topic);
      
      const finishedQuiz = { ...activeQuiz, isFinished: true };
      setActiveQuiz(finishedQuiz);
      
      const note = notes.find(n => n.id === activeQuiz.noteId);
      if (note) {
        setLoadingSummary(true);
        try {
          const summary = await generateImprovementSummary(note.content, activeQuiz.wrongAnswers);
          setActiveQuiz({ ...finishedQuiz, improvementSummary: summary });
        } catch (e) {
          setActiveQuiz({ ...finishedQuiz, improvementSummary: "Keep practicing to master these topics!" });
        } finally {
          setLoadingSummary(false);
        }
      }
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-pulse">
        <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-600 dark:text-slate-400 font-medium text-center px-4">Ivy is crafting your custom challenge...</p>
      </div>
    );
  }

  if (activeQuiz?.isFinished) {
    const percentage = Math.round((activeQuiz.score / (activeQuiz.questions.length || 1)) * 100);
    return (
      <div className="glass-panel p-10 rounded-[3rem] text-center max-w-lg mx-auto transition-colors">
        <div className="text-6xl mb-4">{percentage >= 80 ? '🎓' : percentage >= 50 ? '📚' : '✍️'}</div>
        <h2 className="text-3xl font-black text-slate-800 dark:text-white mb-2">{percentage}% Grade</h2>
        <p className="text-slate-600 dark:text-slate-400 mb-6 font-semibold">Score: {activeQuiz.score} / {activeQuiz.questions.length}</p>
        
        <div className="bg-indigo-50 dark:bg-indigo-950/30 p-6 rounded-[2rem] mb-8 text-left border border-indigo-100 dark:border-indigo-500/10 backdrop-blur-sm">
          <h4 className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-3 flex items-center gap-2">
             <span className="w-2 h-2 bg-indigo-600 dark:bg-indigo-400 rounded-full animate-pulse"></span>
             Expert Analysis
          </h4>
          {loadingSummary ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-3 bg-indigo-100 dark:bg-indigo-900/30 rounded w-full"></div>
              <div className="h-3 bg-indigo-100 dark:bg-indigo-900/30 rounded w-5/6"></div>
            </div>
          ) : (
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
              {activeQuiz.improvementSummary}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <button 
            onClick={startQuiz}
            className="bg-indigo-600 dark:bg-indigo-500 text-white px-8 py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-indigo-600/20 active:scale-95"
          >
            Retry Challenge
          </button>
          <button 
            onClick={() => setActiveQuiz(null)}
            className="text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 text-[10px] font-black uppercase tracking-widest transition-colors"
          >
            Adjust Config
          </button>
        </div>
      </div>
    );
  }

  if (activeQuiz && activeQuiz.questions.length > 0) {
    const q = activeQuiz.questions[activeQuiz.currentIdx];
    const quizProgress = ((activeQuiz.currentIdx) / activeQuiz.questions.length) * 100;

    return (
      <div className="max-w-2xl mx-auto space-y-8 pb-20">
        {/* Quiz Progress Bar */}
        <div className="px-2">
          <div className="flex justify-between items-end mb-2">
            <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">Question {activeQuiz.currentIdx + 1} of {activeQuiz.questions.length}</span>
            <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{Math.round(quizProgress)}% Complete</span>
          </div>
          <div className="h-2 w-full bg-slate-100 dark:bg-slate-800/50 rounded-full overflow-hidden border dark:border-white/5">
             <div 
               className="h-full bg-gradient-to-r from-indigo-600 to-indigo-400 transition-all duration-700 ease-out" 
               style={{ width: `${((activeQuiz.currentIdx + 1) / activeQuiz.questions.length) * 100}%` }}
             />
          </div>
        </div>

        <div className="glass-panel p-10 rounded-[3rem] transition-colors relative overflow-hidden shadow-xl">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl"></div>
          
          <div className="flex justify-between items-center mb-8">
            <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">Inquiry Node</span>
            <div className="flex gap-2">
               <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-white/5 px-3 py-1.5 rounded-xl uppercase tracking-widest border border-white/10">{activeQuiz.difficulty}</span>
            </div>
          </div>
          
          <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-10 leading-tight tracking-tight">{q.question}</h3>
          
          <div className="space-y-4">
            {q.options.map((opt, i) => {
              let btnClass = "w-full text-left p-6 rounded-2xl border-2 transition-all duration-300 font-medium ";
              if (selectedAnswer === null) {
                btnClass += "border-slate-100 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-slate-300";
              } else if (i === q.correctAnswer) {
                btnClass += "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 shadow-lg shadow-emerald-500/10";
              } else if (i === selectedAnswer) {
                btnClass += "border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400";
              } else {
                btnClass += "border-slate-50 dark:border-white/5 opacity-40 grayscale text-slate-400 dark:text-slate-600";
              }

              return (
                <button 
                  key={i} 
                  onClick={() => handleAnswer(i)}
                  className={btnClass}
                >
                  <div className="flex items-center gap-4">
                    <span className={`w-8 h-8 flex items-center justify-center rounded-xl text-xs font-black shrink-0 transition-colors ${
                      selectedAnswer === null ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' : 
                      i === q.correctAnswer ? 'bg-emerald-500 text-white' : 
                      i === selectedAnswer ? 'bg-rose-500 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                    }`}>
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="flex-1">{opt}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedAnswer !== null && (
            <div className="mt-10 pt-10 border-t border-slate-100 dark:border-white/5 animate-in slide-in-from-bottom-4 duration-500">
              <div className="bg-slate-50 dark:bg-black/20 p-6 rounded-3xl border border-slate-100 dark:border-white/5 mb-8">
                <span className="text-[10px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-widest block mb-2">Scholar's Insight</span>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed italic">{q.explanation}</p>
              </div>
              <button 
                onClick={nextQuestion}
                className="w-full bg-indigo-600 dark:bg-indigo-500 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-indigo-600/20 active:scale-95 transition-all"
              >
                {activeQuiz.currentIdx === activeQuiz.questions.length - 1 ? 'Reveal Results' : 'Proceed Forward'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto glass-panel p-10 md:p-12 rounded-[3rem] shadow-xl transition-colors">
      <h2 className="text-3xl font-black text-slate-800 dark:text-white mb-10 text-center uppercase tracking-tighter">Configuration</h2>
      
      <div className="space-y-10">
        <div>
          <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase mb-4 tracking-[0.3em] px-2">Target Asset</label>
          <select 
            className="w-full px-6 py-5 rounded-2xl border-2 border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-slate-950 focus:bg-white dark:focus:bg-slate-950 focus:ring-8 focus:ring-indigo-500/5 focus:border-indigo-500 outline-none text-slate-800 dark:text-white font-bold transition-all"
            value={selectedNoteId}
            onChange={(e) => {
              setSelectedNoteId(e.target.value);
              setSelectedTopic('');
            }}
            disabled={!!quickStart?.noteId}
          >
            {notes.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
          </select>
        </div>

        <div>
           <div className="flex justify-between items-center mb-4 px-2">
              <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em]">Intensity</label>
              <span className="text-indigo-600 dark:text-indigo-400 font-black text-sm">{numQuestions} Questions</span>
           </div>
           <div className="relative h-3 w-full bg-slate-100 dark:bg-slate-800/50 rounded-full shadow-inner">
             <div 
               className="absolute top-0 left-0 h-full bg-gradient-to-r from-indigo-600 to-indigo-400 rounded-full transition-all duration-300 shadow-[0_0_12px_rgba(99,102,241,0.4)]" 
               style={{ width: `${((numQuestions - 1) / 29) * 100}%` }}
             ></div>
             <input 
               type="range" min="1" max="30" step="1" value={numQuestions}
               onChange={(e) => setNumQuestions(parseInt(e.target.value))}
               className="elite-slider absolute top-0 left-0 w-full h-full appearance-none bg-transparent cursor-pointer z-10"
             />
           </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-4 px-2">
            <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em]">Focus Topic</label>
            {!isIdentifyingTopics && topics.length === 0 && (
              <button 
                onClick={handleIdentifyTopics}
                className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest hover:underline"
              >
                Get AI Suggestions
              </button>
            )}
          </div>
          
          <div className="mb-4">
            <input 
              type="text" 
              placeholder="Manual Topic Overide..."
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              className="w-full px-6 py-5 rounded-2xl bg-indigo-50/30 dark:bg-indigo-900/10 border-2 border-indigo-100/50 dark:border-indigo-500/10 focus:bg-white dark:focus:bg-slate-950 focus:ring-8 focus:ring-indigo-500/5 focus:border-indigo-500 outline-none text-slate-800 dark:text-white font-bold transition-all placeholder:text-slate-400 dark:placeholder:text-slate-600"
            />
            <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase mt-2 px-2">Type above to override AI suggestions</p>
          </div>

          {isIdentifyingTopics ? (
            <div className="flex items-center gap-3 px-2">
              <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Scanning Materials...</span>
            </div>
          ) : topics.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => { setSelectedTopic(''); setCustomTopic(''); }}
                className={`px-5 py-2.5 rounded-xl text-[10px] font-black transition-all uppercase tracking-widest border-2 ${
                  selectedTopic === '' && !customTopic 
                    ? 'bg-indigo-600 dark:bg-indigo-500 border-indigo-600 dark:border-indigo-500 text-white shadow-lg' 
                    : 'bg-white dark:bg-slate-950 border-slate-100 dark:border-white/5 text-slate-400 dark:text-slate-500 hover:border-indigo-400'
                }`}
              >
                Comprehensive
              </button>
              {topics.map((t, idx) => (
                <button 
                  key={idx}
                  onClick={() => { setSelectedTopic(t); setCustomTopic(t); }}
                  className={`px-5 py-2.5 rounded-xl text-[10px] font-black transition-all uppercase tracking-widest border-2 ${
                    (selectedTopic === t || customTopic === t)
                      ? 'bg-indigo-600 dark:bg-indigo-500 border-indigo-600 dark:border-indigo-500 text-white shadow-lg' 
                      : 'bg-white dark:bg-slate-950 border-slate-100 dark:border-white/5 text-slate-400 dark:text-slate-500 hover:border-indigo-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase mb-4 tracking-[0.3em] px-2">Complexity</label>
          <div className="grid grid-cols-3 gap-3">
            {(['Easy', 'Medium', 'Hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                onClick={() => { setDifficulty(d); }}
                className={`py-5 px-4 rounded-2xl border-2 font-black text-[10px] uppercase transition-all tracking-widest ${
                  difficulty === d 
                    ? 'bg-indigo-600 dark:bg-indigo-500 border-indigo-600 dark:border-indigo-500 text-white shadow-xl scale-[1.02]' 
                    : 'bg-white dark:bg-slate-950 border-slate-100 dark:border-white/5 text-slate-400 dark:text-slate-500 hover:border-indigo-400'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <button 
          onClick={startQuiz}
          className="w-full bg-indigo-600 dark:bg-indigo-500 text-white py-6 rounded-2xl font-black text-xs uppercase tracking-[0.3em] hover:bg-indigo-700 transition-all shadow-[0_20px_40px_rgba(79,70,229,0.3)] dark:shadow-none active:scale-95"
        >
          Initialize Challenge
        </button>
      </div>

      <style>{`
        .elite-slider::-webkit-slider-thumb {
          height: 26px;
          width: 26px;
          border-radius: 50%;
          background: #ffffff;
          border: 4px solid #6366f1;
          cursor: pointer;
          -webkit-appearance: none;
          margin-top: 0;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        .elite-slider:active::-webkit-slider-thumb {
          transform: scale(1.15);
          box-shadow: 0 6px 16px rgba(0,0,0,0.2);
        }
        .dark .elite-slider::-webkit-slider-thumb {
          background: #1e1b4b;
          border-color: #818cf8;
        }
      `}</style>
    </div>
  );
};
