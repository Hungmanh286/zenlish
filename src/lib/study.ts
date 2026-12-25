/**
 * Từ danh sách lesson + tiến độ, tính xem học viên đã làm gì và nên làm gì tiếp.
 * Chỉ là phép tính trên dữ liệu đã tải, không gọi API.
 */
import type { LessonsResponse, LessonWithSets, ProgressResponse, SetProgress, SetSummary, Skill } from './api';

/** Bộ đề đã nộp ít nhất 1 lần: set_id -> kết quả. */
export type DoneMap = Map<string, SetProgress>;

export function doneMap(progress: ProgressResponse | undefined): DoneMap {
  return new Map(progress?.sets.map((s) => [s.set_id, s]) ?? []);
}

/** Bài trên lớp trước, bài về nhà sau (BTVN xếp theo số). */
export function sortSets(sets: SetSummary[]): SetSummary[] {
  const rank = (s: SetSummary) => (s.kind === 'homework' ? 1000 + (s.number ?? 0) : 0);
  return [...sets].sort((a, b) => rank(a) - rank(b)); // sort giữ nguyên thứ tự khi bằng nhau
}

export interface NextStep {
  set: SetSummary;
  lesson: LessonWithSets;
}

/**
 * Bộ đề nên làm tiếp của một kỹ năng: bộ chưa làm đầu tiên SAU bộ vừa làm gần nhất.
 * Hết thì quay lại tìm bộ bị bỏ qua ở phía trước. null = đã làm hết.
 */
export function nextStep(data: LessonsResponse, done: DoneMap, skill: Skill): NextStep | null {
  const steps = data.lessons
    .filter((l) => l.skill === skill)
    .flatMap((lesson) => sortSets(lesson.sets).map((set) => ({ set, lesson })))
    .filter(({ set }) => set.question_count > 0);
  // `done` giữ thứ tự của server: bộ làm gần nhất đứng đầu.
  const lastId = [...done.keys()].find((id) => steps.some((s) => s.set.id === id));
  const from = steps.findIndex((s) => s.set.id === lastId) + 1; // chưa làm gì -> 0
  const ordered = [...steps.slice(from), ...steps.slice(0, from)];
  return ordered.find((s) => !done.has(s.set.id)) ?? null;
}
