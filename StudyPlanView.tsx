
import React, { useState, useEffect } from 'react';
import { Note, StudyPlan, UserStats, AppView } from '../types';
import { generateStudyPlan } from '../services/geminiService';
import { db } from '../services/db';

interface Props {
  userId: string;
  notes: Note[];
  stats: UserStats;
  onStartStep: (mode: AppView, topic: string) => void;
}

export const StudyPlanView: React.FC<Props> = ({ userId, notes, stats, onStartStep }) => {
  const [goal, setGoal] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      const p = await db.getCurrentPlan(userId);
      setPlan(p);
    };
    load();
  }, [userId]);

  const handleCreatePlan = async () => {
    if (!goal || !targetDate) return;
    setLoading(true);
    try {
      const noteMastery = notes.map(n => ({ title: n.title, mastery: n.mastery }));
      const newPlanData = await generateStudyPlan(goal, targetDate, noteMastery, stats.level);
      
      const newPlan: StudyPlan = {
        ...newPlanData,
        id: Math.random().toString(36).substr(2, 9),
        createdAt: Date.now()
      };

      setPlan(newPlan);
      await db.saveCurrentPlan(userId, newPlan);
    } catch (e) {
      alert("Failed to create study plan. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const clearPlan = async () => {
    setPlan(null);
    await db.saveCurrentPlan(userId, null);
  };

  const mapModeToAppView = (mode: string): AppView => {
    switch(mode) {
      case 'Quiz': return AppView.QUIZ;
      case 'Flashcards': return AppView.FLASHCARDS;
      case 'Chat': return AppView.CHAT;
      default: return AppView.DASHBOARD;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="relative w-24 h-24 mb-10">
           <div className="absolute inset-0 border-4 border-indigo-100 dark:border-indigo-900 rounded-[2rem]"></div>
           <div className="absolute inset-0 border-4 border-indigo-600 dark:border-indigo-400 border-t-transparent rounded-[2rem] animate-spin"></div>
           <div className="absolute inset-0 flex items-center justify-center text-3xl">🧭</div>
        </div>
        <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2 uppercase tracking-tighter">Architecting Roadmap</h3>
        <p className="text-slate-500 dark:text-slate-400 max-w-xs font-medium text-sm">Ivy is synthesizing your study goals into a mastery trajectory...</p>
      </div>
    );
  }

  if (plan) {
    return (
      <div className="max-w-2xl mx-auto space-y-10 pb-20">
        <div className="bg-indigo-600 dark:bg-indigo-700 rounded-[3rem] p-12 text-white shadow-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 animate-pulse-slow"></div>
           <div className="relative z-10 flex justify-between items-start mb-10">
              <div className="flex-1 pr-4">
                <span className="text-[10px] font-black uppercase tracking-[0.4em] opacity-70">Study Trajectory</span>
                <h2 className="text-4xl font-black mt-3 leading-tight tracking-tighter">{plan.goal}</h2>
              </div>
              <button 
                onClick={clearPlan}
                className="bg-white/20 hover:bg-rose-500 p-3 rounded-2xl transition-all backdrop-blur-md border border-white/10 shrink-0"
                title="Discard Roadmap"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1-1v3M4 7h16" /></svg>
              </button>
           </div>
           
           <div className="glass-card p-6 rounded-3xl flex items-center gap-6 backdrop-blur-xl border border-white/20">
              <div className="w-14 h-14 bg-indigo-100 dark:bg-white/10 rounded-2xl flex items-center justify-center text-3xl shrink-0">✨</div>
              <div className="flex-1">
                 <p className="text-[10px] font-black text-indigo-900/60 dark:text-white/60 uppercase tracking-widest">Mastery Strategy</p>
                 <p className="text-sm font-semibold leading-relaxed mt-1 text-indigo-950 dark:text-white">{plan.overallStrategy}</p>
              </div>
           </div>
        </div>

        <div className="relative pl-12 space-y-10 before:absolute before:left-[21px] before:top-4 before:bottom-4 before:w-[3px] before:bg-slate-100 dark:before:bg-white/5">
           {plan.steps.map((step, idx) => (
             <div key={step.id} className="relative animate-in slide-in-from-left duration-700" style={{ animationDelay: `${idx * 200}ms` }}>
                <div className={`absolute left-[-34px] top-2 w-6 h-6 rounded-full border-4 border-white dark:border-slate-900 shadow-xl transition-all z-10 ${step.priority === 'High' ? 'bg-rose-500 shadow-rose-500/20' : step.priority === 'Medium' ? 'bg-amber-500 shadow-amber-500/20' : 'bg-emerald-500 shadow-emerald-500/20'}`}></div>
                <div className="glass-panel p-10 rounded-[3rem] hover:translate-y-[-4px] transition-all group relative overflow-hidden">
                   <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                   
                   <div className="flex justify-between items-center mb-4">
                      <h4 className="font-black text-slate-900 dark:text-white uppercase tracking-tight text-xl">{step.topic}</h4>
                      <div className={`px-4 py-1.5 rounded-2xl text-[10px] font-black uppercase tracking-widest ${
                        step.priority === 'High' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/10' : 'bg-slate-50 dark:bg-white/5 text-slate-400 dark:text-slate-500 border border-slate-100 dark:border-white/5'
                      }`}>
                        {step.priority}
                      </div>
                   </div>
                   
                   <p className="text-sm text-slate-500 dark:text-slate-400 mb-8 leading-relaxed font-medium">{step.description}</p>
                   
                   <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                      <div className="flex items-center gap-4 w-full sm:w-auto">
                        <div className="glass-panel px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-2">
                           <span className="text-lg">⏱️</span> {step.estimatedMinutes}m
                        </div>
                        <div className="bg-indigo-600/10 dark:bg-indigo-500/20 px-4 py-2 rounded-xl text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest border border-indigo-500/10">
                           {step.recommendedMode}
                        </div>
                      </div>
                      <button 
                        onClick={() => onStartStep(mapModeToAppView(step.recommendedMode), step.topic)}
                        className="w-full sm:w-auto bg-indigo-600 dark:bg-indigo-500 text-white px-10 py-4 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 dark:hover:bg-indigo-400 transition-all shadow-xl shadow-indigo-600/20 active:scale-95"
                      >
                        Initiate
                      </button>
                   </div>
                </div>
             </div>
           ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto glass-panel p-10 md:p-14 rounded-[3.5rem] shadow-xl transition-all">
       <div className="text-center mb-12">
          <div className="w-24 h-24 bg-indigo-500/10 dark:bg-indigo-500/20 rounded-[2.5rem] flex items-center justify-center text-4xl mx-auto mb-8 shadow-inner border border-indigo-100/50 dark:border-indigo-500/10">🧭</div>
          <h2 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">Forge Roadmap</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-4 font-medium px-4">Architect a personalized mastery path through your complex study materials using Elite AI.</p>
       </div>

       <div className="space-y-10">
          <div>
             <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em] mb-4 px-2">Objective</label>
             <input 
                type="text" 
                placeholder="e.g. Master Neurobiology Exams"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full px-8 py-6 rounded-3xl bg-slate-50 dark:bg-slate-950/50 border-2 border-slate-100 dark:border-white/5 focus:bg-white dark:focus:bg-slate-950 focus:ring-8 focus:ring-indigo-500/5 focus:border-indigo-500 outline-none text-slate-900 dark:text-white font-black transition-all placeholder:text-slate-300 dark:placeholder:text-slate-700"
             />
          </div>

          <div>
             <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em] mb-4 px-2">Completion Target</label>
             <input 
                type="date" 
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-8 py-6 rounded-3xl bg-slate-50 dark:bg-slate-950/50 border-2 border-slate-100 dark:border-white/5 focus:bg-white dark:focus:bg-slate-950 focus:ring-8 focus:ring-indigo-500/5 focus:border-indigo-500 outline-none text-slate-900 dark:text-white font-black transition-all"
             />
          </div>

          <div className="p-8 bg-amber-50 dark:bg-amber-950/20 rounded-[2.5rem] border border-amber-100/50 dark:border-amber-900/40 flex gap-6 items-start">
             <div className="w-12 h-12 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center text-2xl shadow-sm shrink-0">🧠</div>
             <p className="text-xs text-amber-900/70 dark:text-amber-200/60 font-medium leading-relaxed">
                Elite AI synthesizes your <strong className="text-amber-900 dark:text-amber-100">current mastery metrics</strong> and <strong className="text-amber-900 dark:text-amber-100">historical data</strong> to optimize your study velocity.
             </p>
          </div>

          <button 
             onClick={handleCreatePlan}
             disabled={!goal || !targetDate || notes.length === 0}
             className="w-full bg-indigo-600 dark:bg-indigo-500 text-white py-7 rounded-3xl font-black uppercase tracking-[0.3em] hover:bg-indigo-700 dark:hover:bg-indigo-600 transition-all shadow-[0_20px_40px_rgba(79,70,229,0.3)] dark:shadow-none active:scale-95 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-sm"
          >
             Synthesize Roadmap
          </button>
       </div>
    </div>
  );
};
