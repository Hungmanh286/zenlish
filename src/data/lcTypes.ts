/** Types for the Submarine LC 2026 listening book (data in lcBook.json). */

export type Accent = 'Am' | 'Au' | 'Br' | 'Cn' | 'Ca';
export type Gender = 'M' | 'W';
export type LCPart = 1 | 2 | 3 | 4;
export type SetKind = 'warmup' | 'practice' | 'actual-test' | 'homework';

/** A stretch of a transcript. `b` marks text the book bolded as answer evidence. */
export interface Run {
  t: string;
  b: boolean;
}

export interface Turn {
  gender: Gender;
  accent: Accent;
  runs: Run[];
}

/** One conversation/talk, covering questions qFrom..qTo. */
export interface TalkGroup {
  qFrom: number;
  qTo: number;
  /** One letter per question in the range, e.g. "DBB". */
  answers: string;
  turns: Turn[];
}

export interface LCOption {
  id: string;
  text: string;
}

export interface LCQuestion {
  id: string;
  num: number;
  part: LCPart;
  /** Part 2/3/4 only — Part 1 questions are a photo plus four spoken options. */
  stem?: string;
  options: LCOption[];
  correct: string | null;
  /** Part 1 photo, or the chart for a "Look at the graphic" question. */
  image?: string | null;
  /** Index into the set's `groups`, for Part 3/4. */
  group?: number | null;
}

export interface LCSet {
  id: string;
  lesson: number;
  title: string;
  kind: SetKind;
  parts: LCPart[];
  hasAnswers: boolean;
  hasPhotos: boolean;
  questions: LCQuestion[];
  groups: TalkGroup[];
}

export interface LCBook {
  sets: LCSet[];
}
