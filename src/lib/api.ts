/**
 * Client gọi API của server (server/, chạy bằng Bun).
 *
 * Các kiểu ở đây là "hợp đồng" giữa 2 bên: server cũng import chúng
 * (`import type ... from '../src/lib/api'`), nên nếu server trả về sai hình
 * dạng thì `npm run lint` báo lỗi ngay, không đợi tới lúc chạy.
 *
 * Mọi request gửi kèm cookie đăng nhập (`credentials: 'include'`).
 * Lỗi (status không phải 2xx) ném ra `ApiError` mang thông báo của server;
 * `status === 401` nghĩa là chưa đăng nhập / phiên đã hết hạn.
 */

// ---------------------------------------------------------------------------
// Kiểu dữ liệu
// ---------------------------------------------------------------------------

export type Skill = 'LC' | 'RC';
export type SetKind = 'warmup' | 'practice' | 'actual_test' | 'homework' | 'demo_test';
export type Choice = 'A' | 'B' | 'C' | 'D';

export interface User {
  id: number;
  username: string;
  name: string;
  email: string | null;
}

/** Trả về bởi POST /api/auth/login và GET /api/me. */
export interface MeResponse {
  user: User;
}

export interface OkResponse {
  ok: true;
}

/** Một bộ đề, dạng tóm tắt (dùng trong danh sách). */
export interface SetSummary {
  id: string;
  lesson_id: string | null;
  skill: Skill;
  kind: SetKind;
  /** Số BTVN (10 trong 'BTVN 10'); null nếu không có. */
  number: number | null;
  title: string;
  parts: number[];
  question_count: number;
  /** Số câu đã có đáp án (câu chưa có đáp án thì không chấm). */
  graded_count: number;
  /** File nghe cả bộ, nếu có. */
  full_audio_url: string | null;
}

export interface LessonWithSets {
  id: string;
  skill: Skill;
  number: number;
  title: string;
  parts: number[];
  sets: SetSummary[];
}

export interface LessonsResponse {
  lessons: LessonWithSets[];
  /** Bộ đề không thuộc lesson nào (vd BTVN Reading, Demo Test). */
  other_sets: SetSummary[];
}

/** Một mục lý thuyết của lesson (Markdown, giữ nguyên xuống dòng). */
export interface LessonSection {
  position: number;
  title: string;
  body_md: string;
}

/** Video bài giảng / slide / PDF của cả lesson. */
export interface LessonMedia {
  kind: 'audio' | 'video' | 'image' | 'pdf' | 'slide';
  title: string;
  url: string;
  duration_sec: number | null;
}

export interface LessonDetail {
  lesson: LessonWithSets;
  sections: LessonSection[];
  media: LessonMedia[];
}

/** Một đoạn trong lời thoại; `b` = đoạn giáo trình in đậm (chứa đáp án). */
export interface TranscriptRun {
  t: string;
  b: boolean;
}

export interface TranscriptTurn {
  gender: 'M' | 'W';
  /** 'Am' | 'Br' | 'Au' | 'Cn' | 'Ca' (giọng Mỹ, Anh, Úc, Canada). */
  accent: string;
  runs: TranscriptRun[];
}

/** Một đoạn văn Reading (Part 6/7). */
export interface Passage {
  title?: string | null;
  body: string;
  /** Ghi chú phân tích của giáo trình (dạng văn bản, mục đích...); có ở một số đoạn. */
  notes?: string[] | null;
}

export interface QuestionOption {
  label: Choice;
  text: string;
  text_vi: string | null;
  /** Vì sao lựa chọn này đúng/sai. */
  analysis_vi: string | null;
}

export interface Question {
  id: string;
  position: number;
  /** Số câu in trên đề: '32', '101', hoặc '1.1' (Part 7 đoạn đôi/ba). */
  display_label: string;
  part: number;
  /** Id nhóm trong `SetDetail.groups` (hội thoại, đoạn văn); null với câu đứng riêng. */
  group_id: string | null;
  stem: string | null;
  stem_vi: string | null;
  options: QuestionOption[];
  /** null = chưa có đáp án. */
  correct: Choice | null;
  /** Lời giải (Markdown; giữ nguyên xuống dòng khi hiển thị). */
  explanation_md: string | null;
  audio_url: string | null;
  image_url: string | null;
  video_url: string | null;
}

/** Phần đề dùng chung cho nhiều câu: hội thoại Part 3/4, đoạn văn Part 6/7. */
export interface QuestionGroup {
  id: string;
  part: number;
  transcript: TranscriptTurn[] | null;
  passages: Passage[] | null;
  translation_vi: string | null;
  audio_url: string | null;
  image_url: string | null;
}

export interface SetDetail {
  set: SetSummary;
  /** Theo thứ tự trên đề. */
  questions: Question[];
  /** Theo thứ tự câu đầu tiên của nhóm. */
  groups: QuestionGroup[];
}

export interface VocabList {
  id: string;
  name: string;
  quizlet_url: string | null;
  lesson_id: string | null;
  set_id: string | null;
  entry_count: number;
}

export interface VocabListsResponse {
  lists: VocabList[];
}

export interface VocabEntry {
  id: number;
  position: number;
  term: string;
  pos: string | null;
  ipa: string | null;
  meaning_vi: string | null;
  /** Hộp Leitner (1–5) của người đang đăng nhập; null = chưa ôn lần nào. */
  box: number | null;
  /** Hạn ôn tiếp theo (UTC, 'YYYY-MM-DD HH:MM:SS'); null = chưa ôn. */
  due_at: string | null;
}

export interface VocabListDetail {
  list: VocabList;
  entries: VocabEntry[];
}

export interface DueReview {
  entry_id: number;
  list_id: string;
  term: string;
  pos: string | null;
  ipa: string | null;
  meaning_vi: string | null;
  box: number;
  due_at: string;
}

export interface DueReviewsResponse {
  reviews: DueReview[];
  /** Tổng số từ đến hạn (có thể nhiều hơn `reviews` vì có giới hạn `limit`). */
  total_due: number;
}

export interface ReviewInput {
  entry_id: number;
  /** true = nhớ (lên hộp trên), false = quên (về hộp 1). */
  remembered: boolean;
}

export interface ReviewResult {
  entry_id: number;
  box: number;
  due_at: string;
}

export interface SubmitReviewsResponse {
  reviews: ReviewResult[];
}

export interface AttemptAnswerInput {
  question_id: string;
  /** null = bỏ trống. */
  chosen: Choice | null;
  time_ms?: number;
}

export interface AttemptInput {
  set_id: string;
  /** Có thể thiếu câu: câu không gửi lên được tính là bỏ trống. */
  answers: AttemptAnswerInput[];
  /** Lúc bắt đầu làm (ISO 8601), để tính thời gian làm bài. Bỏ qua = lúc nộp. */
  started_at?: string;
}

export interface PartScore {
  part: number;
  /** Số câu đúng. */
  correct: number;
  /** Số câu có đáp án (được chấm). */
  graded: number;
  /** Tổng số câu của part trong bộ đề. */
  total: number;
}

export interface AnswerResult {
  question_id: string;
  chosen: Choice | null;
  correct: Choice | null;
  /** null = câu chưa có đáp án, không chấm. */
  is_correct: boolean | null;
}

export interface AttemptResult {
  attempt_id: number;
  set_id: string;
  score: number;
  graded: number;
  total: number;
  parts: PartScore[];
  answers: AnswerResult[];
}

export interface SetProgress {
  set_id: string;
  skill: Skill;
  title: string;
  attempts: number;
  last_score: number;
  last_graded: number;
  last_finished_at: string;
  best_score: number;
  best_graded: number;
}

export interface ProgressResponse {
  /** Bộ làm gần nhất đứng đầu. */
  sets: SetProgress[];
}

// ---------------------------------------------------------------------------
// Gọi API
// ---------------------------------------------------------------------------

/** Lỗi từ server: `message` là câu báo lỗi của server (tiếng Việt), `status` là mã HTTP. */
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    // Server luôn trả lỗi dạng {"error": "..."}; nếu không đọc được (vd proxy
    // báo lỗi vì server chưa chạy) thì dùng câu chung.
    let message = `Lỗi ${res.status}`;
    try {
      const data = (await res.json()) as { error?: unknown };
      if (typeof data.error === 'string') message = data.error;
    } catch {
      // giữ câu chung
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

/** Ghép query string, bỏ các tham số không có giá trị. */
function withQuery(path: string, params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) q.set(key, String(value));
  }
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export const api = {
  login: (username: string, password: string) =>
    request<MeResponse>('POST', '/api/auth/login', { username, password }),
  logout: () => request<OkResponse>('POST', '/api/auth/logout', {}),
  me: () => request<MeResponse>('GET', '/api/me'),

  lessons: (skill?: Skill) => request<LessonsResponse>('GET', withQuery('/api/lessons', { skill })),
  lesson: (id: string) => request<LessonDetail>('GET', `/api/lessons/${encodeURIComponent(id)}`),
  set: (id: string) => request<SetDetail>('GET', `/api/sets/${encodeURIComponent(id)}`),

  vocabLists: () => request<VocabListsResponse>('GET', '/api/vocab/lists'),
  vocabList: (id: string) => request<VocabListDetail>('GET', `/api/vocab/lists/${encodeURIComponent(id)}`),
  dueReviews: (opts: { list_id?: string; limit?: number } = {}) =>
    request<DueReviewsResponse>('GET', withQuery('/api/vocab/reviews/due', opts)),
  submitReviews: (reviews: ReviewInput[]) =>
    request<SubmitReviewsResponse>('POST', '/api/vocab/reviews', { reviews }),

  submitAttempt: (input: AttemptInput) => request<AttemptResult>('POST', '/api/attempts', input),
  progress: () => request<ProgressResponse>('GET', '/api/progress'),
};
