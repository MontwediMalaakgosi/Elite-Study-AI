
import React, { useState } from 'react';
import { Friend } from '../types';

interface Props {
  userPoints: number;
  friends: Friend[];
  onAddFriend: (name: string) => void;
}

export const Leaderboard: React.FC<Props> = ({ userPoints, friends, onAddFriend }) => {
  const [activeTab, setActiveTab] = useState<'global' | 'friends'>('global');
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [friendName, setFriendName] = useState('');

  const globalUsers = [
    { id: 'g1', name: 'Alex J.', points: 2850, level: 3, avatar: 'https://picsum.photos/50/50?seed=1' },
    { id: 'g2', name: 'Sarah W.', points: 2420, level: 3, avatar: 'https://picsum.photos/50/50?seed=2' },
    { id: 'you', name: 'You', points: userPoints, level: Math.floor(userPoints / 1000) + 1, avatar: 'https://picsum.photos/100/100?seed=student', isUser: true },
    { id: 'g3', name: 'Liam K.', points: 1980, level: 2, avatar: 'https://picsum.photos/50/50?seed=3' },
    { id: 'g4', name: 'Chloe M.', points: 1550, level: 2, avatar: 'https://picsum.photos/50/50?seed=4' },
    { id: 'g5', name: 'David R.', points: 1200, level: 2, avatar: 'https://picsum.photos/50/50?seed=5' },
    { id: 'g6', name: 'Emma S.', points: 890, level: 1, avatar: 'https://picsum.photos/50/50?seed=6' },
  ].sort((a, b) => b.points - a.points);

  const friendsList = [
    { id: 'you', name: 'You', points: userPoints, level: Math.floor(userPoints / 1000) + 1, avatar: 'https://picsum.photos/100/100?seed=student', isUser: true },
    ...friends
  ].sort((a, b) => b.points - a.points);

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    if (friendName.trim()) {
      onAddFriend(friendName.trim());
      setFriendName('');
      setShowAddFriend(false);
    }
  };

  const currentList = activeTab === 'global' ? globalUsers : friendsList;

  return (
    <div className="max-w-xl mx-auto space-y-6 pb-20">
      <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 dark:from-indigo-800 dark:to-indigo-950 p-8 rounded-3xl text-white shadow-xl relative overflow-hidden transition-colors">
        <div className="relative z-10 text-center">
          <h2 className="text-3xl font-black uppercase tracking-tight mb-2">Study Ranks</h2>
          <p className="text-indigo-100 opacity-80 mb-6">Rise to the top of the leaderboard</p>
          <div className="flex justify-center items-center gap-10">
             <div className="text-center">
                <p className="text-[10px] font-black uppercase opacity-60">Global Position</p>
                <p className="text-3xl font-black">#{globalUsers.findIndex(u => u.isUser) + 1}</p>
             </div>
             <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center text-3xl shadow-inner">🏆</div>
             <div className="text-center">
                <p className="text-[10px] font-black uppercase opacity-60">Your XP</p>
                <p className="text-3xl font-black">{userPoints}</p>
             </div>
          </div>
        </div>
        <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
      </div>

      <div className="bg-slate-200/50 dark:bg-slate-900/50 p-1.5 rounded-2xl flex gap-1 transition-colors">
        <button 
          onClick={() => setActiveTab('global')}
          className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'global' ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
        >
          Global
        </button>
        <button 
          onClick={() => setActiveTab('friends')}
          className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'friends' ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
        >
          Friends
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm transition-colors">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center transition-colors">
          <h3 className="font-black text-slate-800 dark:text-slate-100 uppercase tracking-tighter transition-colors">
            {activeTab === 'global' ? 'Season 1 Rankings' : 'Friend Circle'}
          </h3>
          {activeTab === 'friends' && (
            <button 
              onClick={() => setShowAddFriend(true)}
              className="text-[10px] font-black text-white bg-indigo-600 dark:bg-indigo-500 px-3 py-1.5 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
            >
              + ADD FRIEND
            </button>
          )}
        </div>

        {showAddFriend && (
          <div className="p-6 bg-indigo-50 dark:bg-indigo-950/20 border-b border-indigo-100 dark:border-indigo-900/40 animate-in slide-in-from-top duration-300">
            <form onSubmit={handleAddFriend} className="flex gap-2">
              <input 
                autoFocus
                type="text" 
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder="Enter friend's name..."
                className="flex-1 px-4 py-2 rounded-xl border border-indigo-200 dark:border-indigo-900/50 dark:bg-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
              />
              <button 
                type="submit"
                className="bg-indigo-600 dark:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md"
              >
                Send Invite
              </button>
              <button 
                type="button"
                onClick={() => setShowAddFriend(false)}
                className="text-slate-400 dark:text-slate-500 font-bold px-2 hover:text-slate-600 transition-colors"
              >
                ✕
              </button>
            </form>
          </div>
        )}

        <div className="divide-y divide-slate-50 dark:divide-slate-800">
          {currentList.map((user, i) => (
            <div key={user.id} className={`p-4 flex items-center justify-between transition-colors ${user.isUser ? 'bg-indigo-50/50 dark:bg-indigo-950/20' : ''}`}>
              <div className="flex items-center gap-4">
                <span className={`w-6 text-center font-black text-sm ${i === 0 ? 'text-amber-500' : i === 1 ? 'text-slate-400 dark:text-slate-500' : i === 2 ? 'text-orange-400' : 'text-slate-300 dark:text-slate-700'}`}>
                  {i + 1}
                </span>
                <img src={user.avatar} className="w-10 h-10 rounded-xl border-2 border-white dark:border-slate-800 shadow-sm" />
                <div>
                  <h4 className={`text-sm font-bold ${user.isUser ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-800 dark:text-slate-200'}`}>
                    {user.name}
                    {user.isUser && <span className="ml-2 text-[10px] bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 px-1.5 py-0.5 rounded font-black">YOU</span>}
                  </h4>
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Level {user.level} Scholar</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-black text-slate-800 dark:text-slate-200 text-sm transition-colors">{user.points} XP</p>
              </div>
            </div>
          ))}
          {activeTab === 'friends' && currentList.length <= 1 && (
            <div className="p-12 text-center">
              <div className="text-4xl mb-4 opacity-20 grayscale transition-all">🤝</div>
              <p className="text-slate-400 dark:text-slate-600 text-sm font-medium">No friends added yet. Start your study group!</p>
            </div>
          )}
        </div>
      </div>

      <div className="bg-indigo-50 dark:bg-indigo-950/20 p-6 rounded-3xl border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between transition-colors">
         <div className="flex-1">
            <h4 className="font-bold text-indigo-900 dark:text-indigo-100 mb-1">Study Party</h4>
            <p className="text-xs text-indigo-600 dark:text-indigo-400">Studying with friends increases recall by 23% and doubles your XP rewards!</p>
         </div>
         <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              <img src="https://i.pravatar.cc/100?u=1" className="w-8 h-8 rounded-full border-2 border-white dark:border-slate-800 shadow-sm" />
              <img src="https://i.pravatar.cc/100?u=2" className="w-8 h-8 rounded-full border-2 border-white dark:border-slate-800 shadow-sm" />
              <div className="w-8 h-8 rounded-full border-2 border-white dark:border-slate-800 bg-indigo-200 dark:bg-indigo-900 flex items-center justify-center text-[10px] font-bold text-indigo-600 dark:text-indigo-300">+3</div>
            </div>
         </div>
      </div>
    </div>
  );
};
