
import React, { useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './services/firebase';
import { AppView, Note, UserStats, User, QuizAttempt, FlashcardDeck, PersistentPodcastState, ActiveQuiz } from './types';
import { Dashboard } from './components/Dashboard';
import { NoteUploader } from './components/NoteUploader';
import { Quiz } from './components/Quiz';
import { Flashcards } from './components/Flashcards';
import { Chat } from './components/Chat';
import { BottomNav } from './components/BottomNav';
import { Login } from './components/Login';
import { Profile } from './components/Profile';
import { Settings } from './components/Settings';
import { LectureRecorder } from './components/LectureRecorder';
import { PodcastStudio } from './components/PodcastStudio';
import { Onboarding } from './components/Onboarding';
import { db } from './services/db';

export const LogoIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path d="M15 35L50 18L85 35L50 52L15 35Z" stroke="currentColor" strokeWidth="5.5" strokeLinejoin="round"/>
    <path d="M85 35V52" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round"/>
    <rect x="12" y="48" width="76" height="36" rx="18" stroke="currentColor" strokeWidth="5.5"/>
    <circle cx="34" cy="66" r="11" stroke="currentColor" strokeWidth="4.5"/>
    <circle cx="66" cy="66" r="11" stroke="currentColor" strokeWidth="4.5"/>
    <circle cx="34" cy="66" r="4" fill="currentColor"/>
    <circle cx="66" cy="66" r="4" fill="currentColor"/>
    <circle cx="34" cy="66" r="4" fill="currentColor"/>
    <circle cx="66" cy="66" r="4" fill="currentColor"/>
    <circle cx="34" cy="66" r="4" fill="currentColor"/>
    <circle cx="66" cy="66" r="4" fill="currentColor"/>
  </svg>
);

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [view, setView] = useState<AppView>(AppView.ONBOARDING);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => db.getTheme());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isNavExpanded, setIsNavExpanded] = useState(true);
  
  const [notes, setNotes] = useState<Note[]>([]);
  const [quizHistory, setQuizHistory] = useState<QuizAttempt[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  
  const mainRef = useRef<HTMLDivElement>(null);
  const lastScrollTop = useRef(0);

  // PERSISTENT SESSIONS
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuiz | null>(null);
  const [podcastState, setPodcastState] = useState<PersistentPodcastState | null>(() => ({
    isGenerating: false, status: '', audioReady: false, transcript: [], audioBuffer: null,
    mode: 'monologue', speakerA: { name: 'Professor Ivy', voice: 'Kore' },
    speakerB: { name: 'Dr. Sage', voice: 'Puck' }, selectedNoteId: '',
    playbackProgress: 0, pauseTime: 0
  }));

  // Firebase Auth Observer
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const mappedUser: User = {
          id: firebaseUser.uid,
          name: firebaseUser.displayName || 'Scholar',
          email: firebaseUser.email || '',
          avatar: firebaseUser.photoURL || undefined
        };
        setUser(mappedUser);
        setView(AppView.DASHBOARD);
      } else {
        setUser(null);
        if (view !== AppView.ONBOARDING) {
          setView(AppView.AUTH);
        }
      }
      setIsLoadingAuth(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    db.setTheme(theme);
  }, [theme]);

  // Async data loading from Firestore
  useEffect(() => {
    const loadUserData = async () => {
      if (user) {
        try {
          const [n, q, d, s] = await Promise.all([
            db.getNotes(user.id),
            db.getQuizHistory(user.id),
            db.getDecks(user.id),
            db.getStats(user.id)
          ]);
          setNotes(n);
          setQuizHistory(q);
          setDecks(d);
          setStats(s);
        } catch (e) {
          console.error("Failed to sync with cloud vault", e);
        }
      }
    };
    loadUserData();
  }, [user]);

  useEffect(() => {
    const handleScroll = () => {
      if (!mainRef.current) return;
      const st = mainRef.current.scrollTop;
      
      if (st > lastScrollTop.current && st > 50) {
        setIsNavExpanded(false);
      } else if (st < lastScrollTop.current - 10) {
        setIsNavExpanded(true);
      }
      lastScrollTop.current = st <= 0 ? 0 : st;
    };
    const el = mainRef.current;
    el?.addEventListener('scroll', handleScroll, { passive: true });
    return () => el?.removeEventListener('scroll', handleScroll);
  }, []);

  const addPoints = async (amount: number) => {
    if (!stats || !user) return;
    const newPoints = stats.points + amount;
    const newStats = { ...stats, points: newPoints, level: Math.floor(newPoints / 1000) + 1 };
    setStats(newStats);
    await db.setStats(user.id, newStats);
  };

  const handleNavigate = (v: AppView) => { 
    setView(v); 
    setIsNavExpanded(true); 
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setView(AppView.AUTH);
      setIsSettingsOpen(false);
    } catch (e) {
      console.error("Logout failed", e);
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (user) {
      setNotes(prev => prev.filter(n => n.id !== id));
      await db.deleteNote(user.id, id);
    }
  };

  const handleRenameNote = async (id: string, t: string) => {
    if (user) {
      setNotes(prev => prev.map(n => n.id === id ? { ...n, title: t } : n));
      // In a real app we'd update specific doc, but saveNotes handles merge-style sets
      const noteToUpdate = notes.find(n => n.id === id);
      if (noteToUpdate) {
        await db.saveNotes(user.id, [{ ...noteToUpdate, title: t }]);
      }
    }
  };

  if (isLoadingAuth) {
    return (
      <div className="h-screen w-screen bg-[#fbfcfe] dark:bg-slate-950 flex flex-col items-center justify-center">
        <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl animate-pulse">
           <LogoIcon className="w-10 h-10" />
        </div>
      </div>
    );
  }

  if (!user || !stats) {
    if (view === AppView.ONBOARDING) {
      return <Onboarding onStart={() => setView(AppView.AUTH)} />;
    }
    return <Login onLogin={(u) => { setUser(u); setView(AppView.DASHBOARD); }} />;
  }

  return (
    <div className="h-[100dvh] w-screen bg-[#fbfcfe] dark:bg-slate-950 flex flex-col md:flex-row font-sans">
      
      {/* DESKTOP TACTICAL SIDEBAR */}
      <aside className="hidden md:flex flex-col w-24 lg:w-64 bg-white dark:bg-slate-900 border-r border-slate-100 dark:border-white/5 z-50">
        <div className="p-8 flex flex-col h-full">
          <div className="mb-12 flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-600/20">
              <LogoIcon className="w-7 h-7" />
            </div>
            <h1 className="hidden lg:block text-lg font-black text-slate-900 dark:text-white uppercase tracking-tighter">Elite AI</h1>
          </div>
          
          <nav className="flex-1 space-y-2">
            {[
              { id: AppView.DASHBOARD, label: 'Vault', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
              { id: AppView.TRANSCRIBE, label: 'Scribe', icon: 'M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z' },
              { id: AppView.PODCAST, label: 'Studio', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
              { id: AppView.QUIZ, label: 'Test', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2' },
              { id: AppView.CHAT, label: 'Ivy AI', icon: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z' },
              { id: AppView.PROFILE, label: 'Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' }
            ].map((item) => (
              <button 
                key={item.id} 
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all ${view === item.id ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
              >
                <svg className="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d={item.icon} /></svg>
                <span className="hidden lg:block text-xs uppercase tracking-widest">{item.label}</span>
              </button>
            ))}
          </nav>

          <button 
            onClick={() => setIsSettingsOpen(true)}
            className="mt-auto flex items-center gap-4 px-4 py-4 rounded-2xl text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924-1.756-3.35 0a1.724 1.724 0 00-2.573-1.066-1.543.94-3.31-.826-2.37-2.37-1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><circle cx="12" cy="12" r="3" strokeWidth="2.5" /></svg>
            <span className="hidden lg:block text-xs uppercase tracking-widest">Settings</span>
          </button>
        </div>
      </aside>

      <main ref={mainRef} className={`flex-1 h-full overflow-y-auto relative z-10 ${view === AppView.CHAT ? 'p-0' : 'p-4 md:p-12 pb-32'}`}>
        {/* MOBILE TOP BAR */}
        <header className="md:hidden flex items-center justify-between mb-10 py-5 px-4 animate-in fade-in slide-in-from-top-2 duration-500">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-600 rounded-[1.25rem] flex items-center justify-center text-white shadow-xl shadow-indigo-600/30">
              <LogoIcon className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter capitalize">{view}</h1>
          </div>
          <button onClick={() => setIsSettingsOpen(true)} className="w-12 h-12 flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/5 rounded-[1.25rem] shadow-sm professional-shadow">
            <svg className="w-6 h-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
          </button>
        </header>

        <div className="animate-in fade-in duration-700 h-full max-w-6xl mx-auto">
          {(() => {
            switch (view) {
              case AppView.UPLOAD: return <NoteUploader onUpload={async (n) => { setNotes(prev => [n, ...prev]); await db.saveNotes(user.id, [n]); setView(AppView.DASHBOARD); addPoints(100); }} />;
              case AppView.QUIZ: return <Quiz notes={notes} activeQuiz={activeQuiz} setActiveQuiz={setActiveQuiz} onComplete={async (p, nid, count, score, diff) => { await addPoints(p); const attempt = { id: Math.random().toString(36).substr(2, 9), noteId: nid, noteTitle: notes.find(n=>n.id===nid)?.title || 'Note', score, totalQuestions: count, difficulty: diff, timestamp: Date.now() }; setQuizHistory(prev => [attempt, ...prev]); await db.addQuizAttempt(user.id, attempt); }} />;
              case AppView.FLASHCARDS: return <Flashcards notes={notes} onComplete={(p) => addPoints(p)} onSaveDeck={async (d) => { setDecks(prev => [d, ...prev]); await db.saveDecks(user.id, [d]); }} savedDecks={decks} />;
              case AppView.CHAT: return <Chat notes={notes} user={user} onLiveToggle={setIsLiveActive} onOpenSettings={() => setIsSettingsOpen(true)} isNavExpanded={isNavExpanded} />;
              case AppView.PODCAST: return <PodcastStudio notes={notes} persistentState={podcastState} setPersistentState={setPodcastState} onCancel={() => setView(AppView.DASHBOARD)} onSaveAsNote={async (n) => { setNotes(prev => [n, ...prev]); await db.saveNotes(user.id, [n]); addPoints(50); }} />;
              case AppView.PROFILE: return <Profile user={user} stats={stats} notes={notes} quizHistory={quizHistory} flashcardDecks={decks} onStudyDeck={(d) => { setView(AppView.FLASHCARDS); }} onDeleteDeck={async (id) => { setDecks(prev => prev.filter(d=>d.id!==id)); await db.deleteDeck(user.id, id); }} onNavigate={handleNavigate} onUpdateUser={async (u) => setUser(await db.updateUser(u))} />;
              case AppView.TRANSCRIBE: return <LectureRecorder onSave={async (n) => { setNotes(prev => [n, ...prev]); await db.saveNotes(user.id, [n]); setView(AppView.DASHBOARD); addPoints(100); }} onCancel={() => setView(AppView.DASHBOARD)} />;
              case AppView.DASHBOARD:
              default: return <Dashboard notes={notes} stats={stats} onNavigate={handleNavigate} onDeleteNote={handleDeleteNote} onRenameNote={handleRenameNote} />;
            }
          })()}
        </div>
      </main>

      {!isLiveActive && <BottomNav currentView={view} setView={handleNavigate} hasNotes={notes.length > 0} isExpanded={isNavExpanded} setIsExpanded={setIsNavExpanded} />}
      <Settings isOpen={isSettingsOpen} user={user} onClose={() => setIsSettingsOpen(false)} onLogout={handleLogout} theme={theme} onToggleTheme={() => setTheme(t => t === 'light' ? 'dark' : 'light')} onEditProfile={() => { setIsSettingsOpen(false); setView(AppView.PROFILE); }} />
    </div>
  );
};

export default App;
