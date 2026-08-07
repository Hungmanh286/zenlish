export type PartType = 'Part 1' | 'Part 2' | 'Part 3' | 'Part 4' | 'Part 5' | 'Part 6' | 'Part 7';

export interface QuestionOption {
  id: string; // 'A' | 'B' | 'C' | 'D'
  text: string;
}

export interface Question {
  id: number;
  part: PartType;
  questionText: string;
  contextText?: string; // For Part 6/7 reading passages
  options: QuestionOption[];
  correctAnswer: string; // 'A' | 'B' | 'C' | 'D'
  explanation: string;
  translation: string;
  grammarCategory?: string; // e.g., 'Word Form', 'Verb Tense', 'Preposition'
}

export interface TheorySection {
  title: string;
  content: string;
  tableHeaders?: string[];
  tableRows?: string[][];
  examples?: { sentence: string; translation: string; note?: string }[];
  bulletPoints?: string[];
}

export interface Lesson {
  id: number;
  title: string;
  subtitle: string;
  pageRange: string;
  grammarFocus: string;
  summary: string;
  theorySections: TheorySection[];
  threeStepsGuide?: string[];
  questions: Question[];
}

export interface UserTarget {
  targetScore: number;
  minimumScore: number;
  studentName: string;
  signedDate: string;
  lcTarget: number; // e.g. 80/100 questions -> 405 pts
  rcTarget: number; // e.g. 72/100 questions -> 350 pts
  reasons: string[];
}

export interface DailyReminderConfig {
  enabled: boolean;
  time: string; // "20:00"
  daysOfWeek: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
  dailyQuestionGoal: number; // e.g. 20 questions
  soundEnabled: boolean;
}

export interface UserProgress {
  completedLessons: number[];
  questionsAnswered: number;
  correctAnswers: number;
  streakDays: number;
  lastStudiedDate: string; // YYYY-MM-DD
  bookmarkedQuestionIds: number[];
  answersHistory: Record<number, string>; // questionId -> selectedOption
}

export interface ToeicTopic {
  id: number;
  name: string;
  englishName: string;
  description: string;
  vocabSample: string[];
}
