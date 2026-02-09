
import React, { useState, useEffect, useRef } from 'react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth } from '../services/firebase';
import { User } from '../types';
import { db } from '../services/db';
import { LogoIcon } from '../App';

interface Props {
  onLogin: (user: User) => void;
}

export const Login: React.FC<Props> = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authStep, setAuthStep] = useState<'form' | 'loading' | 'success'>('form');

  const firstInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstInputRef.current?.focus();
    setError(null);
  }, [isLogin]);

  const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!validateEmail(email)) {
      setError("Please provide a valid institutional email address.");
      return;
    }
    if (password.length < 6) {
      setError("Passkey must be at least 6 characters for vault security.");
      return;
    }
    if (!isLogin && !name.trim()) {
      setError("Scholar name is required to initialize your profile.");
      return;
    }

    setLoading(true);
    setAuthStep('loading');
    
    try {
      if (isLogin) {
        // Firebase Login
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const fbUser = userCredential.user;
        const mappedUser: User = {
          id: fbUser.uid,
          name: fbUser.displayName || 'Scholar',
          email: fbUser.email || '',
          avatar: fbUser.photoURL || undefined
        };
        setAuthStep('success');
        setTimeout(() => onLogin(mappedUser), 800);
      } else {
        // Firebase Signup
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const fbUser = userCredential.user;
        
        // Update display name in Firebase
        await updateProfile(fbUser, { displayName: name.trim() });
        
        const mappedUser: User = {
          id: fbUser.uid,
          name: name.trim(),
          email: fbUser.email || '',
          avatar: undefined
        };
        
        // Initialize default local vault records for the new UID
        db.setStats(fbUser.uid, {
          points: 0,
          streak: 0,
          lastStudyDate: '',
          badges: ['Scholar-Initiate'],
          level: 1
        });

        setAuthStep('success');
        setTimeout(() => onLogin(mappedUser), 800);
      }
    } catch (err: any) {
      console.error(err);
      let message = "An infrastructure error occurred during authentication.";
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        message = "Access Denied: Record not found or password mismatch.";
      } else if (err.code === 'auth/email-already-in-use') {
        message = "Credentials already exist in the academic registry.";
      } else if (err.code === 'auth/invalid-credential') {
        message = "Invalid credentials provided.";
      }
      setError(message);
      setAuthStep('form');
      setLoading(false);
    }
  };

  if (authStep === 'loading') {
    return (
      <div className="min-h-screen w-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
         <div className="relative w-24 h-24 mb-10">
            <div className="absolute inset-0 border-4 border-indigo-100 dark:border-indigo-900/30 rounded-[2.5rem]"></div>
            <div className="absolute inset-0 border-4 border-indigo-600 dark:border-indigo-500 border-t-transparent rounded-[2.5rem] animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <LogoIcon className="w-10 h-10 text-indigo-600 dark:text-indigo-400" />
            </div>
         </div>
         <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter mb-2">Architecting Session</h2>
         <p className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-[0.4em] animate-pulse">Synchronizing Vault Records...</p>
      </div>
    );
  }

  if (authStep === 'success') {
    return (
      <div className="min-h-screen w-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 animate-in zoom-in-110 duration-1000">
         <div className="w-24 h-24 bg-emerald-500 rounded-[2.5rem] flex items-center justify-center text-white text-5xl shadow-2xl shadow-emerald-500/20 mb-8">
           ✓
         </div>
         <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter mb-2">Vault Open</h2>
         <p className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-[0.4em]">Welcome back, Scholar.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 relative overflow-hidden transition-colors duration-500">
      <div className="absolute top-[-20%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-indigo-600/10 blur-[120px] animate-pulse pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-violet-600/10 blur-[120px] animate-pulse [animation-delay:2s] pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-10 animate-in fade-in slide-in-from-top-4 duration-1000">
          <div className="w-20 h-20 bg-indigo-600 rounded-[2rem] flex items-center justify-center text-white mx-auto mb-6 shadow-2xl rotate-3 hover:rotate-0 transition-transform duration-500 p-3">
            <LogoIcon className="w-full h-full" />
          </div>
          <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter">Elite Study <span className="text-indigo-600">AI</span></h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-3 uppercase text-[10px] tracking-[0.3em]">Precision Learning Infrastructure</p>
        </div>

        <div className="glass-panel p-10 rounded-[3rem] animate-in fade-in zoom-in-95 duration-500 relative shadow-2xl border border-white dark:border-white/5">
          <div className="flex bg-slate-200/50 dark:bg-slate-900/50 p-1.5 rounded-2xl mb-10 border border-slate-100 dark:border-white/5">
            <button 
              type="button"
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all ${isLogin ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xl' : 'text-slate-500 dark:text-slate-500 hover:text-slate-700'}`}
            >
              Sign In
            </button>
            <button 
              type="button"
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all ${!isLogin ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xl' : 'text-slate-500 dark:text-slate-500 hover:text-slate-700'}`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="mb-8 p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-500 text-[10px] font-black uppercase tracking-widest text-center animate-shake leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {!isLogin && (
              <div className="animate-in slide-in-from-left-4 duration-300">
                <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 px-2">Scholar Identity</label>
                <input 
                  ref={firstInputRef}
                  required
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Professor Jordan"
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-semibold"
                />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 px-2">Campus Email</label>
              <input 
                ref={isLogin ? firstInputRef : null}
                required
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="identity@university.edu"
                className="w-full px-6 py-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-semibold"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 px-2">Secure Passkey</label>
              <div className="relative group">
                <input 
                  required
                  type={showPassword ? "text" : "password"} 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-semibold pr-16"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-indigo-600 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d={showPassword ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268-2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} /></svg>
                </button>
              </div>
            </div>

            <button 
              disabled={loading}
              type="submit"
              className="w-full bg-indigo-600 dark:bg-indigo-500 text-white py-5 rounded-2xl font-black text-xs uppercase tracking-[0.3em] shadow-xl hover:translate-y-[-2px] active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none"
            >
              {isLogin ? 'Establish Session' : 'Initialize Vault'}
            </button>
          </form>
        </div>

        <p className="mt-10 text-center text-[10px] font-black text-slate-400 dark:text-slate-600 uppercase tracking-[0.5em] px-10 leading-relaxed opacity-60">
           Elite Platform 3.5 • Real Firebase Auth Connected
        </p>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        .animate-shake { animation: shake 0.2s ease-in-out 2; }
      `}</style>
    </div>
  );
};
