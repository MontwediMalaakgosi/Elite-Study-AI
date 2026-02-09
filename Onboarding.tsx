
import React from 'react';
import { LogoIcon } from '../App';

interface Props {
  onStart: () => void;
}

export const Onboarding: React.FC<Props> = ({ onStart }) => {
  return (
    <div className="min-h-screen bg-[#fbfcfe] dark:bg-slate-950 text-slate-900 dark:text-white overflow-y-auto font-sans selection:bg-indigo-500 selection:text-white">
      {/* HEADER */}
      <nav className="fixed top-0 left-0 right-0 z-[100] px-6 py-6 md:px-12 md:py-8 flex justify-between items-center backdrop-blur-xl border-b border-slate-100 dark:border-white/5 bg-white/60 dark:bg-slate-950/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg">
            <LogoIcon className="w-6 h-6" />
          </div>
          <span className="font-black text-lg uppercase tracking-tighter">Elite Study AI</span>
        </div>
        <button 
          onClick={onStart}
          className="bg-slate-900 dark:bg-white text-white dark:text-slate-950 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl hover:scale-105 active:scale-95 transition-all"
        >
          Initialize Session
        </button>
      </nav>

      {/* HERO SECTION */}
      <section className="relative pt-40 pb-20 px-6 md:px-12 max-w-7xl mx-auto overflow-hidden">
        <div className="absolute top-20 right-0 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[120px] -z-10 animate-pulse-slow"></div>
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-rose-500/5 rounded-full blur-[100px] -z-10"></div>

        <div className="space-y-12 max-w-4xl">
          <div className="space-y-6">
            <div className="flex items-center gap-3 animate-in slide-in-from-left duration-700">
              <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-full text-[9px] font-black uppercase tracking-[0.3em] border border-indigo-100 dark:border-indigo-900/40">Neural Protocol v3.5</span>
              <div className="flex gap-1">
                <div className="w-1 h-1 rounded-full bg-indigo-400 animate-pulse"></div>
                <div className="w-1 h-1 rounded-full bg-indigo-400 animate-pulse [animation-delay:0.2s]"></div>
              </div>
            </div>
            <h1 className="text-6xl md:text-8xl font-black tracking-tighter leading-[0.85] animate-in slide-in-from-bottom-8 duration-1000">
              Master <span className="text-indigo-600">Complex</span> Intelligence <span className="opacity-20 italic">Instantly.</span>
            </h1>
            <p className="text-xl md:text-2xl text-slate-500 dark:text-slate-400 max-w-2xl font-medium leading-relaxed animate-in fade-in duration-1000 [animation-delay:400ms]">
              The high-fidelity study ecosystem that converts static data into interactive mastery loops using forensic AI precision.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 animate-in fade-in duration-1000 [animation-delay:600ms]">
            <button 
              onClick={onStart}
              className="bg-indigo-600 text-white px-10 py-6 rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-2xl shadow-indigo-600/30 hover:bg-indigo-700 active:scale-95 transition-all"
            >
              Enter Study Vault
            </button>
            <div className="px-8 py-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/10 professional-shadow text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Secure Infrastructure Active
            </div>
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES GRID */}
      <section className="py-32 px-6 md:px-12 max-w-7xl mx-auto space-y-24">
        <div className="text-center space-y-4">
          <h2 className="text-4xl md:text-5xl font-black uppercase tracking-tighter">Tactical Ecosystem</h2>
          <p className="text-slate-400 uppercase text-[10px] font-black tracking-[0.5em]">Modular Learning Components</p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[
            {
              title: "Multimodal Ingest",
              desc: "Synthesize static PDFs, YouTube lectures, or live audio into structured knowledge nodes.",
              icon: "📄",
              color: "indigo"
            },
            {
              title: "Ivy Neural Tutor",
              desc: "Context-aware AI partner that engages in deep dialogue based on your specific study assets.",
              icon: "🧠",
              color: "emerald"
            },
            {
              title: "Adaptive Challenge",
              desc: "Intelligence-driven testing that identifies and eliminates knowledge gaps with precision.",
              icon: "🎯",
              color: "amber"
            },
            {
              title: "Active Recall",
              desc: "AI-curated flashcard decks optimized for long-term memory and conceptual assimilation.",
              icon: "🗂️",
              color: "rose"
            },
            {
              title: "Intelligence Broadcast",
              desc: "Convert your notes into high-fidelity AI podcasts with custom host identities.",
              icon: "🎙️",
              color: "violet"
            },
            {
              title: "Forensic Scribe",
              desc: "Gapless, zero-latency transcription of live lectures with immediate neural summarization.",
              icon: "✍️",
              color: "cyan"
            }
          ].map((feature, i) => (
            <div key={i} className="group bg-white dark:bg-slate-900 p-10 rounded-[3rem] border border-slate-100 dark:border-white/5 professional-shadow hover:translate-y-[-8px] transition-all duration-500">
              <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-4xl mb-8 group-hover:scale-110 transition-transform">
                {feature.icon}
              </div>
              <h3 className="text-2xl font-black mb-4 tracking-tighter uppercase">{feature.title}</h3>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-medium">{feature.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SHOWCASE SECTION */}
      <section className="py-32 bg-slate-900 dark:bg-indigo-900/20 text-white overflow-hidden relative">
        <div className="max-w-7xl mx-auto px-6 md:px-12 grid lg:grid-cols-2 gap-20 items-center">
          <div className="space-y-8 relative z-10">
            <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.4em]">Integrated Intelligence</span>
            <h2 className="text-5xl md:text-7xl font-black tracking-tighter leading-none">Your Notes, <span className="text-indigo-400">Transformed.</span></h2>
            <p className="text-xl text-indigo-100/60 leading-relaxed font-medium">
              Don't just read. Interact. Ivy AI analyzes every word of your uploaded material to provide real-time tutoring, instant query resolution, and structured study plans.
            </p>
            <div className="space-y-4">
              {['100% Secure Local Archival', 'Multimodal Recognition Engine', 'Customizable Mastery Metrics'].map((check, i) => (
                <div key={i} className="flex items-center gap-4">
                   <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center text-[10px]">✓</div>
                   <span className="font-bold text-sm tracking-tight">{check}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="relative group perspective">
            <div className="w-full aspect-square bg-white/5 rounded-[4rem] border border-white/10 backdrop-blur-xl professional-shadow p-8 rotate-y-12 group-hover:rotate-y-0 transition-transform duration-1000 relative">
               <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/10 to-transparent pointer-events-none" />
               <div className="h-full w-full rounded-[3rem] border border-white/5 bg-slate-900 flex flex-col p-8 space-y-8 overflow-hidden">
                  <div className="flex gap-2">
                    <div className="w-3 h-3 rounded-full bg-rose-500/50" />
                    <div className="w-3 h-3 rounded-full bg-amber-500/50" />
                    <div className="w-3 h-3 rounded-full bg-emerald-500/50" />
                  </div>
                  <div className="space-y-4 opacity-40">
                    <div className="h-4 w-3/4 bg-white/10 rounded-full" />
                    <div className="h-4 w-full bg-white/10 rounded-full" />
                    <div className="h-4 w-5/6 bg-white/10 rounded-full" />
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <div className="w-32 h-32 bg-indigo-600 rounded-3xl animate-liquid-morph shadow-[0_0_40px_rgba(79,70,229,0.4)]" />
                  </div>
                  <div className="flex justify-between items-center px-2">
                    <div className="h-2 w-20 bg-indigo-500/30 rounded-full" />
                    <div className="h-8 w-24 bg-white/10 rounded-xl" />
                  </div>
               </div>
            </div>
            {/* Floating Elements */}
            <div className="absolute -top-10 -right-10 w-32 h-32 bg-rose-600 rounded-3xl flex items-center justify-center text-4xl shadow-2xl animate-float">🎯</div>
            <div className="absolute -bottom-10 -left-10 w-24 h-24 bg-emerald-600 rounded-3xl flex items-center justify-center text-3xl shadow-2xl animate-float [animation-delay:2s]">🧠</div>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-40 text-center px-6">
        <div className="max-w-2xl mx-auto space-y-12">
           <h2 className="text-5xl md:text-7xl font-black tracking-tighter uppercase">Initialize Mastery</h2>
           <p className="text-slate-500 dark:text-slate-400 font-medium text-lg leading-relaxed">
             Join the elite scholars using automated neural study infrastructure to dominate complex academic fields.
           </p>
           <button 
             onClick={onStart}
             className="w-full max-w-sm bg-indigo-600 text-white py-7 rounded-3xl font-black uppercase tracking-[0.4em] text-sm shadow-2xl shadow-indigo-600/30 hover:scale-[1.02] active:scale-[0.98] transition-all"
           >
             Begin Session
           </button>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-20 border-t border-slate-100 dark:border-white/5 text-center px-6">
         <div className="w-12 h-12 bg-slate-100 dark:bg-slate-900 rounded-2xl flex items-center justify-center text-slate-400 mx-auto mb-8">
           <LogoIcon className="w-6 h-6" />
         </div>
         <p className="text-[10px] font-black text-slate-300 dark:text-slate-700 uppercase tracking-[0.5em] mb-4">Elite Study Platform • Neural Engine 3.5.2</p>
         <div className="flex justify-center gap-8 text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
           <a href="#" className="hover:text-indigo-600 transition-colors">Infrastructure Status</a>
           <a href="#" className="hover:text-indigo-600 transition-colors">Privacy Protocol</a>
           <a href="#" className="hover:text-indigo-600 transition-colors">Institute Access</a>
         </div>
      </footer>
    </div>
  );
};
