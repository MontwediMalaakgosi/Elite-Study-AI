
import React from 'react';
import { AppView } from '../types';

interface Props {
  currentView: AppView;
  setView: (view: AppView) => void;
  hasNotes: boolean;
  isVisible?: boolean;
  isExpanded?: boolean;
  setIsExpanded?: (val: boolean) => void;
}

export const BottomNav: React.FC<Props> = ({ currentView, setView, hasNotes, isVisible = true, isExpanded = true, setIsExpanded }) => {
  const items = [
    { id: AppView.DASHBOARD, label: 'HOME', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { id: AppView.TRANSCRIBE, label: 'REC', icon: 'M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z' },
    { id: AppView.PODCAST, label: 'STUDIO', icon: 'M12 11c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6 2c0-3.3-2.7-6-6-6s-6 2.7-6 6v7h12v-7zm-2 0H8v5h8v-5z', disabled: !hasNotes },
    { id: AppView.QUIZ, label: 'QUIZ', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2', disabled: !hasNotes },
    { id: AppView.CHAT, label: 'IVY', icon: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z', disabled: !hasNotes },
    { id: AppView.PROFILE, label: 'ME', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  ];

  const activeIndex = items.findIndex(item => item.id === currentView);
  const itemWidthPercent = 100 / items.length;

  if (!isVisible) return null;

  return (
    <div 
      className={`md:hidden fixed left-0 right-0 flex justify-center z-[100] transition-all duration-[700ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
        isExpanded 
          ? 'bottom-6 scale-100 opacity-100 px-6' 
          : 'bottom-[-20px] scale-[0.96] opacity-95 px-8' 
      }`}
    >
      <div className="w-full max-w-sm liquid-glass rounded-[2.25rem] pt-3 pb-2 px-1.5 flex justify-between items-center relative border border-white/40 dark:border-white/10 shadow-2xl overflow-hidden backdrop-blur-3xl min-h-[64px]">
        
        {/* INTERACTIVE TOGGLE HANDLE */}
        <button 
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded?.(!isExpanded);
          }}
          className="absolute top-0 left-0 right-0 h-3 flex items-center justify-center group/handle z-20"
          aria-label={isExpanded ? "Retract navigation" : "Expand navigation"}
        >
          <div className={`w-8 h-1 rounded-full transition-all duration-500 ${
            isExpanded 
              ? 'bg-slate-300 dark:bg-slate-600 scale-x-50 opacity-30 group-hover/handle:scale-x-100 group-hover/handle:opacity-100' 
              : 'bg-indigo-500 scale-x-100 opacity-80'
          }`} />
        </button>

        {/* LIQUID SELECTOR PILL */}
        <div 
          className="absolute top-3 bottom-1.5 bg-indigo-600 dark:bg-indigo-500 rounded-2xl transition-all duration-[600ms] ease-[cubic-bezier(0.2,1,0.3,1)] shadow-lg shadow-indigo-600/30"
          style={{ 
            width: `calc(${itemWidthPercent}% - 8px)`, 
            left: `calc(${activeIndex * itemWidthPercent}% + 4px)`,
            opacity: isExpanded ? 1 : 0 
          }}
        />

        {items.map((item) => {
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={(e) => {
                if (isExpanded) {
                  !item.disabled && setView(item.id);
                } else {
                  e.stopPropagation();
                  setIsExpanded?.(true);
                }
              }}
              className={`relative z-10 flex flex-col items-center justify-center py-1.5 flex-1 rounded-2xl transition-all duration-500 ${
                isActive && isExpanded ? 'text-white' : item.disabled ? 'opacity-10 grayscale pointer-events-none' : 'text-slate-400 dark:text-slate-500'
              } ${!isExpanded ? 'translate-y-[-8px] scale-90' : ''}`}
            >
              <svg className={`w-5 h-5 mb-1 transition-all duration-500 ${isActive && isExpanded ? 'scale-110' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d={item.icon} />
              </svg>
              <span className={`text-[7px] font-black uppercase tracking-widest leading-none transition-opacity duration-500 ${isActive && isExpanded ? 'opacity-100' : 'opacity-60'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
