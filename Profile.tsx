
import React, { useState, useMemo } from 'react';
import { User, UserStats, Note, QuizAttempt, AppView, FlashcardDeck } from '../types';
import { db } from '../services/db';

interface Props {
  user: User;
  stats: UserStats;
  notes: Note[];
  quizHistory: QuizAttempt[];
  flashcardDecks: FlashcardDeck[];
  onStudyDeck: (deck: FlashcardDeck) => void;
  onDeleteDeck: (id: string) => void;
  onNavigate: (view: AppView) => void;
  onUpdateUser: (user: User) => void;
}

const AVATAR_PRESETS = [
  'https://i.pravatar.cc/150?u=1',
  'https://i.pravatar.cc/150?u=2',
  'https://i.pravatar.cc/150?u=3',
  'https://i.pravatar.cc/150?u=4',
  'https://i.pravatar.cc/150?u=5',
  'https://i.pravatar.cc/150?u=6',
];

export const Profile: React.FC<Props> = ({ 
  user, stats, notes, quizHistory, flashcardDecks, 
  onStudyDeck, onDeleteDeck, onNavigate, onUpdateUser
}) => {
  const [activeTab, setActiveTab] = useState<'analytics' | 'vault' | 'achievements' | 'activity'>('analytics');
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(user.name);
  const [editAvatar, setEditAvatar] = useState(user.avatar || '');
  
  const currentPlan = db.getCurrentPlan(user.id);

  // Analytics Calculations
  const masteryDistribution = useMemo(() => {
    const dist = { expert: 0, proficient: 0, learning: 0, novice: 0 };
    notes.forEach(n => {
      if (n.mastery >= 90) dist.expert++;
      else if (n.mastery >= 70) dist.proficient++;
      else if (n.mastery >= 40) dist.learning++;
      else dist.novice++;
    });
    return dist;
  }, [notes]);

  const formatTimestamp = (ts: number) => {
    return new Intl.DateTimeFormat('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    }).format(new Date(ts));
  };

  const handleSaveProfile = () => {
    onUpdateUser({ ...user, name: editName, avatar: editAvatar });
    setIsEditing(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-12 pb-32 animate-in fade-in duration-700">
      
      {/* VERTICAL IDENTITY SECTION */}
      <div className="flex flex-col items-center text-center space-y-8 pt-6">
        <div className="relative group cursor-pointer" onClick={() => setIsEditing(true)}>
          <div className="w-44 h-44 rounded-[3.5rem] bg-indigo-600 flex items-center justify-center text-white text-6xl font-black shadow-2xl shadow-indigo-200 dark:shadow-none overflow-hidden border-[6px] border-white dark:border-slate-800 ring-1 ring-slate-100 dark:ring-white/5 transition-transform group-hover:scale-105">
            {editAvatar ? <img src={editAvatar} className="w-full h-full object-cover" /> : user.name[0]}
            <div className="absolute inset-0 bg-indigo-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
               <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </div>
          </div>
          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 bg-indigo-600 text-white px-5 py-2 rounded-2xl shadow-xl shadow-indigo-500/30 flex items-center gap-2 border-2 border-white dark:border-slate-800">
             <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
             <span className="text-[10px] font-black uppercase tracking-widest">Lv. {stats.level}</span>
          </div>
        </div>

        {isEditing ? (
          <div className="w-full space-y-6 animate-in slide-in-from-top-4 duration-500 bg-white dark:bg-slate-900/60 p-10 rounded-[3rem] border border-slate-100 dark:border-white/5 shadow-2xl">
            <div className="space-y-4">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] block text-left px-2">Customize Name</label>
              <input 
                autoFocus
                type="text" 
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-6 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white font-black text-xl outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
              />
            </div>
            
            <div className="space-y-4">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] block text-left px-2">Select Avatar Preset</label>
              <div className="flex flex-wrap justify-center gap-4">
                {AVATAR_PRESETS.map((p, i) => (
                  <button 
                    key={i} 
                    onClick={() => setEditAvatar(p)}
                    className={`w-14 h-14 rounded-2xl overflow-hidden border-4 transition-all ${editAvatar === p ? 'border-indigo-600 scale-110 shadow-lg' : 'border-white dark:border-slate-700 hover:scale-105'}`}
                  >
                    <img src={p} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-4 pt-4">
               <button 
                onClick={() => { setIsEditing(false); setEditName(user.name); setEditAvatar(user.avatar || ''); }}
                className="flex-1 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest hover:text-slate-600"
               >
                 Discard
               </button>
               <button 
                onClick={handleSaveProfile}
                className="flex-[2] bg-indigo-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-lg shadow-indigo-100"
               >
                 Apply Changes
               </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <h2 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter leading-none">{user.name}</h2>
              <p className="text-indigo-600 dark:text-indigo-400 font-black text-[10px] uppercase tracking-[0.4em]">Elite Academic Profile</p>
            </div>
            <button 
              onClick={() => setIsEditing(true)}
              className="px-6 py-2.5 bg-slate-100 dark:bg-slate-800 text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] rounded-xl border dark:border-white/5 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 hover:text-indigo-600 transition-all"
            >
              Modify Identity
            </button>
          </div>
        )}

        {/* Vertical Stat Cards */}
        {!isEditing && (
          <div className="w-full space-y-4">
            {[
              { label: 'Total Points', value: stats.points.toLocaleString(), suffix: 'XP', icon: '💎', color: 'indigo' },
              { label: 'Mastery Average', value: notes.length ? Math.round(notes.reduce((a,b)=>a+b.mastery,0)/notes.length) : 0, suffix: '%', icon: '🧠', color: 'emerald' },
              { label: 'Study Streak', value: stats.streak, suffix: 'Days', icon: '🔥', color: 'orange' }
            ].map((m, i) => (
              <div key={i} className="flex items-center justify-between p-6 bg-white dark:bg-slate-800/40 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-white/5 group transition-all hover:scale-[1.01]">
                <div className="flex items-center gap-5">
                  <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-xl shadow-inner border border-slate-100 dark:border-slate-800 group-hover:rotate-6 transition-transform">
                    {m.icon}
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{m.label}</p>
                    <p className="text-lg font-black text-slate-900 dark:text-white">{m.value}<span className="text-[10px] ml-1 opacity-40 font-bold uppercase">{m.suffix}</span></p>
                  </div>
                </div>
                <div className="w-2 h-2 rounded-full bg-slate-200 dark:bg-slate-700" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* NAVIGATION TABS */}
      {!isEditing && (
        <>
          <div className="flex bg-slate-100 dark:bg-slate-900/50 p-2 rounded-[2.5rem] gap-2 border border-slate-200 dark:border-white/5">
            {[
              { id: 'analytics', label: 'Stats', icon: '📊' },
              { id: 'vault', label: 'Vault', icon: '💎' },
              { id: 'achievements', label: 'Awards', icon: '🏆' },
              { id: 'activity', label: 'Time', icon: '⏱️' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-4 rounded-3xl text-[9px] font-black uppercase tracking-widest transition-all flex flex-col items-center justify-center gap-2 ${
                  activeTab === tab.id 
                    ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-lg' 
                    : 'text-slate-400 dark:text-slate-500 hover:text-slate-600'
                }`}
              >
                <span className="text-xl">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-1000">
            
            {activeTab === 'analytics' && (
              <div className="space-y-6">
                <div className="glass-panel p-10 rounded-[3rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-white/5">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest mb-8">Knowledge Matrix</h3>
                  <div className="space-y-6">
                    {[
                      { label: 'Expert', count: masteryDistribution.expert, color: 'bg-emerald-500' },
                      { label: 'Proficient', count: masteryDistribution.proficient, color: 'bg-indigo-500' },
                      { label: 'Learning', count: masteryDistribution.learning, color: 'bg-amber-500' },
                      { label: 'New', count: masteryDistribution.novice, color: 'bg-slate-300' }
                    ].map((lvl, i) => (
                      <div key={i} className="space-y-2">
                        <div className="flex justify-between items-end">
                          <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{lvl.label}</span>
                          <span className="text-xs font-black text-slate-900 dark:text-white">{lvl.count} Assets</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                            <div 
                              className={`h-full ${lvl.color} transition-all duration-1000`} 
                              style={{ width: `${(lvl.count / Math.max(1, notes.length)) * 100}%` }}
                            />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'vault' && (
              <div className="space-y-4">
                {notes.map(note => (
                  <div key={note.id} className="bg-white dark:bg-slate-800/40 p-6 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-white/5 flex items-center justify-between group">
                    <div className="flex items-center gap-5">
                      <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-2xl border border-slate-100 dark:border-slate-800">
                        {note.sourceType === 'youtube' ? '🎬' : '📄'}
                      </div>
                      <div>
                        <h4 className="text-base font-black text-slate-900 dark:text-white tracking-tight">{note.title}</h4>
                        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">{note.mastery}% Mastered</p>
                      </div>
                    </div>
                    <button onClick={() => onNavigate(AppView.CHAT)} className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-600 hover:text-white transition-all">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'achievements' && (
              <div className="grid grid-cols-2 gap-4">
                {[
                  { icon: '🔥', label: 'Streak King', desc: '7 Day Streak' },
                  { icon: '🎓', label: 'Master', desc: 'Reach Lv. 10' },
                  { icon: '💎', label: 'Hoarder', desc: '10 Study Assets' },
                  { icon: '🎯', label: 'Precision', desc: '90%+ Accuracy' }
                ].map((award, i) => (
                  <div key={i} className="bg-white dark:bg-slate-800/40 p-8 rounded-[3rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-white/5 text-center flex flex-col items-center">
                    <div className="w-16 h-16 rounded-2xl bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-3xl mb-4 border dark:border-slate-800 shadow-inner">
                      {award.icon}
                    </div>
                    <h4 className="text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-tighter mb-1 leading-tight">{award.label}</h4>
                    <p className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{award.desc}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="bg-white dark:bg-slate-800/40 rounded-[3rem] border border-slate-100 dark:border-white/5 overflow-hidden shadow-xl shadow-slate-200/50 dark:shadow-none">
                <div className="divide-y divide-slate-50 dark:divide-white/5">
                    {[...quizHistory, ...notes].sort((a,b) => b.timestamp - a.timestamp).slice(0, 8).map((activity: any, i) => {
                      const isQuiz = 'score' in activity;
                      return (
                        <div key={i} className="p-6 flex items-center justify-between">
                          <div className="flex items-center gap-4">
                              <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-lg border dark:border-slate-800">
                                {isQuiz ? '🎯' : '📄'}
                              </div>
                              <div>
                                <h4 className="text-xs font-black text-slate-900 dark:text-white truncate max-w-[140px]">{isQuiz ? activity.noteTitle : activity.title}</h4>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{formatTimestamp(activity.timestamp)}</p>
                              </div>
                          </div>
                          <p className="text-sm font-black text-indigo-600 dark:text-indigo-400">
                            {isQuiz ? `${activity.score}/${activity.totalQuestions}` : '+Asset'}
                          </p>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
