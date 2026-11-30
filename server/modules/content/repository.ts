import { createHash } from 'node:crypto';
import { db } from '../../db/index.ts';
import type { Lesson, PartType, Question } from '../../../src/types.ts';

// Lớp duy nhất biết về SQL của nội dung: đổi giữa dòng trong DB (snake_case, JSON dạng chuỗi)
// và type Lesson/Question mà frontend đang dùng.

type Row = Record<string, unknown>;

export type QuestionStatus = 'draft' | 'approved' | 'published' | 'rejected';

export interface QuestionFilter {
  part?: string;
  category?: string;
  lessonId?: number;
}

const QUESTION_SELECT = `
  SELECT q.*, p.content AS passage_content
  FROM questions q
  LEFT JOIN passages p ON p.id = q.passage_id
`;

function toQuestion(row: Row): Question {
  return {
    id: row.id as number,
    part: row.part as PartType,
    questionText: row.question_text as string,
    contextText: (row.passage_content as string | null) ?? undefined,
    options: JSON.parse(row.options as string),
    correctAnswer: row.correct_answer as string,
    explanation: row.explanation as string,
    translation: row.translation as string,
    grammarCategory: (row.grammar_category as string | null) ?? undefined,
  };
}

function toLesson(row: Row, questions: Question[]): Lesson {
  return {
    id: row.id as number,
    title: row.title as string,
    subtitle: row.subtitle as string,
    pageRange: row.page_range as string,
    grammarFocus: row.grammar_focus as string,
    summary: row.summary as string,
    theorySections: JSON.parse(row.theory_sections as string),
    threeStepsGuide: row.three_steps_guide ? JSON.parse(row.three_steps_guide as string) : undefined,
    questions,
  };
}

/** Câu hỏi đã xuất bản, lọc theo part / chủ điểm / bài học. */
export function listQuestions(filter: QuestionFilter = {}): Question[] {
  const where = ["q.status = 'published'"];
  const params: (string | number)[] = [];
  if (filter.part) {
    where.push('q.part = ?');
    params.push(filter.part);
  }
  if (filter.category) {
    where.push('q.grammar_category = ?');
    params.push(filter.category);
  }
  if (filter.lessonId !== undefined) {
    where.push('q.lesson_id = ?');
    params.push(filter.lessonId);
  }
  const sql = `${QUESTION_SELECT} WHERE ${where.join(' AND ')} ORDER BY q.lesson_id, q.position, q.id`;
  return db.prepare(sql).all(...params).map(toQuestion);
}

/** Tất cả bài học kèm câu hỏi đã xuất bản, cùng hình dạng với SUBMARINE_LESSONS cũ. */
export function listLessons(): Lesson[] {
  const byLesson = new Map<number, Question[]>();
  const rows = db
    .prepare(`${QUESTION_SELECT} WHERE q.status = 'published' AND q.lesson_id IS NOT NULL ORDER BY q.position, q.id`)
    .all();
  for (const row of rows) {
    const lessonId = row.lesson_id as number;
    if (!byLesson.has(lessonId)) byLesson.set(lessonId, []);
    byLesson.get(lessonId)!.push(toQuestion(row));
  }
  return db
    .prepare('SELECT * FROM lessons ORDER BY position')
    .all()
    .map((row) => toLesson(row, byLesson.get(row.id as number) ?? []));
}

export function getLesson(id: number): Lesson | undefined {
  const row = db.prepare('SELECT * FROM lessons WHERE id = ?').get(id);
  return row ? toLesson(row, listQuestions({ lessonId: id })) : undefined;
}

// Hai hàm insert...IfMissing bên dưới KHÔNG ghi đè dòng đã có. Sau lần nạp đầu tiên, DB là
// nguồn chính: nội dung đã sửa hoặc trạng thái đã duyệt trong DB không bị seed chạy lại làm mất.
// Trả về true nếu thực sự thêm dòng mới.

export function insertLessonIfMissing(lesson: Lesson, position: number): boolean {
  const result = db.prepare(
    `INSERT INTO lessons (id, position, title, subtitle, page_range, grammar_focus, summary, theory_sections, three_steps_guide)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`,
  ).run(
    lesson.id,
    position,
    lesson.title,
    lesson.subtitle,
    lesson.pageRange,
    lesson.grammarFocus,
    lesson.summary,
    JSON.stringify(lesson.theorySections),
    lesson.threeStepsGuide ? JSON.stringify(lesson.threeStepsGuide) : null,
  );
  return result.changes > 0;
}

/** Trả về id của đoạn văn, tạo mới nếu chưa có. Hai đoạn giống hệt nhau dùng chung một dòng. */
export function findOrCreatePassage(content: string): number {
  const hash = createHash('sha256').update(content).digest('hex');
  db.prepare('INSERT INTO passages (content, content_hash) VALUES (?, ?) ON CONFLICT(content_hash) DO NOTHING').run(
    content,
    hash,
  );
  // Dòng chắc chắn tồn tại: hoặc vừa được thêm ở trên, hoặc đã có từ trước (DO NOTHING).
  return db.prepare('SELECT id FROM passages WHERE content_hash = ?').get(hash)!.id as number;
}

export function insertQuestionIfMissing(
  question: Question,
  opts: { lessonId: number | null; position: number; status: QuestionStatus },
): boolean {
  if (db.prepare('SELECT 1 FROM questions WHERE id = ?').get(question.id)) return false;
  const passageId = question.contextText ? findOrCreatePassage(question.contextText) : null;
  db.prepare(
    `INSERT INTO questions (id, lesson_id, passage_id, position, part, question_text, options,
                            correct_answer, explanation, translation, grammar_category, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    question.id,
    opts.lessonId,
    passageId,
    opts.position,
    question.part,
    question.questionText,
    JSON.stringify(question.options),
    question.correctAnswer,
    question.explanation,
    question.translation,
    question.grammarCategory ?? null,
    opts.status,
  );
  return true;
}
