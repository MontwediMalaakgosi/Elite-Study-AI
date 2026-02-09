
import { Note, QuizAttempt, FlashcardDeck, StudyPlan, UserStats, User, ChatSession } from '../types';
import { updateProfile } from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  getDocs, 
  query, 
  orderBy, 
  deleteDoc,
  updateDoc
} from 'firebase/firestore';
import { auth, firestore } from './firebase';

const STORAGE_KEYS = {
  THEME: 'elite_theme'
};

export const db = {
  /**
   * Updates user profile in Firebase Auth.
   */
  updateUser: async (user: User): Promise<User> => {
    const fbUser = auth.currentUser;
    if (!fbUser) throw new Error("No authenticated session found.");
    
    await updateProfile(fbUser, { 
      displayName: user.name, 
      photoURL: user.avatar 
    });
    
    return { ...user, id: fbUser.uid };
  },

  // UI Settings remain in localStorage for instant theme application before DB load
  getTheme: (): 'light' | 'dark' => (localStorage.getItem(STORAGE_KEYS.THEME) as 'light' | 'dark') || 'light',
  setTheme: (theme: 'light' | 'dark') => localStorage.setItem(STORAGE_KEYS.THEME, theme),

  // --- FIRESTORE PERSISTENCE ---

  getStats: async (userId: string): Promise<UserStats> => {
    const snap = await getDoc(doc(firestore, 'users', userId));
    if (snap.exists() && snap.data().stats) {
      return snap.data().stats as UserStats;
    }
    const defaultStats: UserStats = {
      points: 0, streak: 0, lastStudyDate: '', badges: ['Scholar-Initiate'], level: 1
    };
    await setDoc(doc(firestore, 'users', userId), { stats: defaultStats }, { merge: true });
    return defaultStats;
  },
  
  setStats: async (userId: string, stats: UserStats) => 
    await setDoc(doc(firestore, 'users', userId), { stats }, { merge: true }),

  getNotes: async (userId: string): Promise<Note[]> => {
    const q = query(collection(firestore, 'users', userId, 'notes'), orderBy('timestamp', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as Note);
  },
    
  saveNotes: async (userId: string, notes: Note[]) => {
    // Bulk save for initial sync/migration or state updates
    for (const note of notes) {
      await setDoc(doc(firestore, 'users', userId, 'notes', note.id), note);
    }
  },

  deleteNote: async (userId: string, noteId: string) => {
    await deleteDoc(doc(firestore, 'users', userId, 'notes', noteId));
  },

  getChatSessions: async (userId: string): Promise<ChatSession[]> => {
    const q = query(collection(firestore, 'users', userId, 'chats'), orderBy('lastActive', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as ChatSession);
  },
    
  saveChatSession: async (userId: string, session: ChatSession) => {
    await setDoc(doc(firestore, 'users', userId, 'chats', session.id), session);
  },

  deleteChatSession: async (userId: string, sessionId: string) => {
    await deleteDoc(doc(firestore, 'users', userId, 'chats', sessionId));
  },

  getQuizHistory: async (userId: string): Promise<QuizAttempt[]> => {
    const q = query(collection(firestore, 'users', userId, 'quizzes'), orderBy('timestamp', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as QuizAttempt);
  },
    
  addQuizAttempt: async (userId: string, attempt: QuizAttempt) => {
    await setDoc(doc(firestore, 'users', userId, 'quizzes', attempt.id), attempt);
  },

  getDecks: async (userId: string): Promise<FlashcardDeck[]> => {
    const q = query(collection(firestore, 'users', userId, 'decks'), orderBy('timestamp', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as FlashcardDeck);
  },
    
  saveDecks: async (userId: string, decks: FlashcardDeck[]) => {
    for (const deck of decks) {
      await setDoc(doc(firestore, 'users', userId, 'decks', deck.id), deck);
    }
  },

  deleteDeck: async (userId: string, deckId: string) => {
    await deleteDoc(doc(firestore, 'users', userId, 'decks', deckId));
  },

  getCurrentPlan: async (userId: string): Promise<StudyPlan | null> => {
    const snap = await getDoc(doc(firestore, 'users', userId));
    return snap.exists() ? (snap.data().currentPlan as StudyPlan || null) : null;
  },
    
  saveCurrentPlan: async (userId: string, plan: StudyPlan | null) => 
    await setDoc(doc(firestore, 'users', userId), { currentPlan: plan }, { merge: true }),
};
