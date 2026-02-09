
export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface QuizAttempt {
  id: string;
  noteId: string;
  noteTitle: string;
  score: number;
  totalQuestions: number;
  difficulty: Difficulty;
  timestamp: number;
  topic?: string;
}

export interface ActiveQuiz {
  questions: QuizQuestion[];
  wrongAnswers: {question: string, userAnswer: string, correctExplanation: string}[];
  currentIdx: number;
  score: number;
  difficulty: Difficulty;
  noteId: string;
  topic?: string;
  numQuestions: number;
  isFinished: boolean;
  improvementSummary: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  timestamp: number;
  mastery: number; // 0-100
  chatHistory?: ChatMessage[];
  sourceType?: 'text' | 'pdf' | 'youtube' | 'recorded';
  sourceUrl?: string;
  groundingSources?: any[];
  suggestedTopics?: string[];
  summary?: string;
  arrangement?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  noteId?: string; // Optional if general chat
  history: ChatMessage[];
  timestamp: number;
  lastActive: number;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export interface Flashcard {
  front: string;
  back: string;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  noteId: string;
  topic: string;
  cards: Flashcard[];
  timestamp: number;
  lastStudied?: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  image?: {
    data: string;
    mimeType: string;
  };
}

export interface UserStats {
  points: number;
  streak: number;
  lastStudyDate: string; // YYYY-MM-DD
  badges: string[];
  level: number;
}

export interface StudyStep {
  id: string;
  topic: string;
  description: string;
  priority: 'High' | 'Medium' | 'Low';
  estimatedMinutes: number;
  recommendedMode: 'Quiz' | 'Flashcards' | 'Chat';
  completed?: boolean;
}

export interface StudyPlan {
  id: string;
  goal: string;
  targetDate: string;
  steps: StudyStep[];
  overallStrategy: string;
  createdAt: number;
  completedAt?: number;
}

export interface Friend {
  id: string;
  name: string;
  points: number;
  level: number;
  avatar: string;
  isInvitePending?: boolean;
}

export interface PersistentPodcastState {
  isGenerating: boolean;
  status: string;
  audioReady: boolean;
  transcript: { speaker: string, text: string }[];
  audioBuffer: AudioBuffer | null;
  mode: 'monologue' | 'debate';
  speakerA: { name: string, voice: string };
  speakerB: { name: string, voice: string };
  selectedNoteId: string;
  playbackProgress: number;
  pauseTime: number;
}

export enum AppView {
  ONBOARDING = 'onboarding',
  DASHBOARD = 'dashboard',
  QUIZ = 'quiz',
  FLASHCARDS = 'flashcards',
  CHAT = 'chat',
  UPLOAD = 'upload',
  PODCAST = 'podcast',
  LEADERBOARD = 'leaderboard',
  PLAN = 'plan',
  AUTH = 'auth',
  PROFILE = 'profile',
  TRANSCRIBE = 'transcribe'
}
