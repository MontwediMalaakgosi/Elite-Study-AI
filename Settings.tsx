
import React from 'react';
import { User } from '../types';
import { soundService } from '../services/soundService';

interface Props {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onEditProfile: () => void;
}

export const Settings: React.FC<Props> = ({ user, isOpen, onClose, onLogout, theme, onToggleTheme, onEditProfile }) => {
  const [soundsEnabled, setSoundsEnabled] = React.useState(true);

  if (!isOpen) return null;

  const toggleSounds = () => {
    const newVal = !soundsEnabled;
    setSoundsEnabled(newVal);
    soundService.setEnabled(newVal);
    if (newVal) soundService.playClick();
  };

  const clearVault = () => {
    if (confirm("Are you sure? This will permanently wipe your Study Vault and Progress for this account.")) {
      localStorage.clear();
      window.location.reload();
    }
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 md:p-8 animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-slate-900/20 dark:bg-slate-950/60 backdrop-blur-xl" onClick={onClose}></div>
      
      <div className="relative w-full max-w-lg bg-slate-50/90 dark:bg-slate-900/90 rounded-[3.5rem] border border-white dark:border-white/5 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-500 flex flex-col h-fit max-h-[90vh]">
        
        {/* Header Section */}
        <div className="px-10 pt-10 pb-6 relative">
          <button 
            onClick={onClose}
            className="absolute top-8 right-8 w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm border border-slate-100 dark:border-slate-700 z-10"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>

          <div className="space-y-1">
            <h2 className="text-[28px] font-black text-slate-900 dark:text-white tracking-tighter uppercase leading-none">Command Settings</h2>
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em]">Infrastructure Configuration</p>
          </div>
        </div>

        <div className="p-8 space-y-10 overflow-y-auto no-scrollbar flex-1">
          
          {/* Identity Section */}
          <section className="space-y-6">
            <h3 className="text-[11px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.4em] px-4">Identity</h3>
            <div className="flex items-center gap-5 p-6 bg-white dark:bg-slate-800/40 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-white/5 transition-all">
              <div className="w-20 h-20 rounded-[1.75rem] bg-indigo-600 flex items-center justify-center text-white text-3xl font-black shadow-lg overflow-hidden border-4 border-white dark:border-slate-700">
                {user.avatar ? <img src={user.avatar} className="w-full h-full object-cover" /> : user.name[0]}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xl font-black text-slate-900 dark:text-white truncate tracking-tight">{user.name}</h4>
                <p className="text-xs text-slate-400 dark:text-slate-500 font-bold truncate tracking-tight">{user.email}</p>
              </div>
              <button 
                onClick={onEditProfile}
                className="px-6 py-3 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:scale-105 active:scale-95 transition-all"
              >
                Edit
              </button>
            </div>
          </section>

          {/* Preferences Section */}
          <section className="space-y-6">
            <h3 className="text-[11px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.4em] px-4">Environment</h3>
            <div className="space-y-4">
              
              {/* Theme Toggle Card */}
              <div 
                className="flex items-center justify-between p-6 bg-white dark:bg-slate-800/40 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-white/5"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-slate-900 text-amber-500 flex items-center justify-center shadow-inner">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" /></svg>
                  </div>
                  <span className="text-sm font-black text-slate-800 dark:text-slate-200 uppercase tracking-tight">Dark Mode</span>
                </div>
                
                <button 
                  onClick={onToggleTheme}
                  className={`w-14 h-8 rounded-full p-1 transition-all duration-300 flex items-center ${theme === 'dark' ? 'bg-indigo-600' : 'bg-slate-200'}`}
                >
                  <div className={`w-6 h-6 bg-white rounded-full shadow-md transition-transform duration-300 ${theme === 'dark' ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Sound Toggle Card */}
              <div 
                className="flex items-center justify-between p-6 bg-white dark:bg-slate-800/40 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-white/5"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-slate-900 text-indigo-500 flex items-center justify-center shadow-inner">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /></svg>
                  </div>
                  <span className="text-sm font-black text-slate-800 dark:text-slate-200 uppercase tracking-tight">Audio Feedback</span>
                </div>
                
                <button 
                  onClick={toggleSounds}
                  className={`w-14 h-8 rounded-full p-1 transition-all duration-300 flex items-center ${soundsEnabled ? 'bg-indigo-600' : 'bg-slate-200'}`}
                >
                  <div className={`w-6 h-6 bg-white rounded-full shadow-md transition-transform duration-300 ${soundsEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>

            </div>
          </section>

          {/* Danger Zone */}
          <section className="space-y-6">
            <h3 className="text-[11px] font-black text-rose-500 dark:text-rose-400 uppercase tracking-[0.4em] px-4">Critical</h3>
            <div className="space-y-3">
              <button 
                onClick={onLogout}
                className="w-full flex items-center gap-4 p-5 bg-white dark:bg-slate-800/40 border border-slate-100 dark:border-white/5 rounded-3xl text-slate-600 dark:text-slate-400 transition-all hover:bg-slate-50 dark:hover:bg-slate-800 group"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-xl group-hover:scale-110 transition-transform">🚪</div>
                <div>
                   <p className="text-xs font-black uppercase tracking-[0.1em] text-slate-900 dark:text-white">Terminate Session</p>
                   <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Sign out of your account</p>
                </div>
              </button>

              <button 
                onClick={clearVault}
                className="w-full flex items-center gap-4 p-5 bg-rose-50 dark:bg-rose-900/10 border border-rose-100 dark:border-rose-900/30 rounded-3xl text-rose-500 transition-all hover:bg-rose-100 dark:hover:bg-rose-900/20 group"
              >
                <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center text-lg group-hover:rotate-12 transition-transform shadow-lg shadow-rose-500/20">🗑️</div>
                <div>
                   <p className="text-xs font-black uppercase tracking-[0.1em]">Wipe Study Vault</p>
                   <p className="text-[9px] font-bold opacity-60 uppercase tracking-widest">Permanent Data Removal</p>
                </div>
              </button>
            </div>
          </section>

        </div>

        {/* Footer */}
        <div className="p-10 bg-white dark:bg-slate-900/80 text-center border-t border-slate-100 dark:border-white/5">
           <p className="text-[10px] font-black text-slate-300 dark:text-slate-600 uppercase tracking-[0.4em]">Elite Study Platform • Version 3.4.2</p>
        </div>
      </div>
    </div>
  );
};
