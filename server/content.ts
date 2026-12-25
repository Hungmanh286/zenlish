/**
 * Nội dung học: lesson, bộ đề, câu hỏi, danh sách từ vựng (chỉ đọc).
 *
 * Mỗi hàm: chạy vài câu SQL, rồi chuyển dòng DB (cột *_json là chuỗi) thành
 * đúng kiểu trong src/lib/api.ts. Không gộp thành một câu SQL khổng lồ: tách
 * từng bước (bộ đề -> câu hỏi -> lựa chọn -> nhóm) dễ đọc và dễ sửa hơn.
 */
import type { SQLValue } from 'bun:sqlite';
import type {
  Choice,
  LessonDetail,
  LessonMedia,
  LessonSection,
  LessonWithSets,
  LessonsResponse,
  Passage,
  Question,
  QuestionGroup,
  QuestionOption,
  SetDetail,
  SetKind,
  SetSummary,
  Skill,
  TranscriptTurn,
  VocabEntry,
  VocabList,
  VocabListDetail,
  VocabListsResponse,
} from '../src/lib/api';
import { db } from './db';
import { type AuthCtx, HttpError, isContentId, json } from './http';
import { mediaUrl } from './media';

// ---------------------------------------------------------------------------
// Bộ đề
// ---------------------------------------------------------------------------

interface SetRow {
  id: string;
  lesson_id: string | null;
  skill: Skill;
  kind: SetKind;
  number: number | null;
  title: string;
  parts_json: string;
  full_audio_id: string | null;
  question_count: number;
  graded_count: number;
}

/**
 * Các bộ đề kèm số câu. `where` là đoạn SQL viết sẵn trong code này (không
 * bao giờ lấy từ request) nên ghép thẳng được; giá trị thì luôn qua dấu `?`.
 *
 * Media chỉ được trả URL khi file ở trạng thái 'ok' (JOIN có điều kiện
 * status): file hỏng/thiếu thì URL = null, frontend biết mà ẩn nút phát.
 */
function querySets(where: string, ...params: SQLValue[]): SetSummary[] {
  const rows = db
    .query<SetRow>(
      `SELECT s.id, s.lesson_id, s.skill, s.kind, s.number, s.title, s.parts_json,
              fa.id AS full_audio_id,
              COUNT(sq.question_id) AS question_count,
              COUNT(q.correct)      AS graded_count     -- COUNT(cột) bỏ qua NULL = câu chưa có đáp án
       FROM question_sets s
       LEFT JOIN media_files fa ON fa.id = s.full_audio_id AND fa.status = 'ok'
       LEFT JOIN set_questions sq ON sq.set_id = s.id
       LEFT JOIN questions q ON q.id = sq.question_id
       WHERE ${where}
       GROUP BY s.id
       ORDER BY CASE s.kind WHEN 'warmup' THEN 1 WHEN 'practice' THEN 2 WHEN 'actual_test' THEN 3
                            WHEN 'homework' THEN 4 ELSE 5 END,
                s.number, s.id`,
    )
    .all(...params);
  return rows.map((r) => ({
    id: r.id,
    lesson_id: r.lesson_id,
    skill: r.skill,
    kind: r.kind,
    number: r.number,
    title: r.title,
    parts: JSON.parse(r.parts_json) as number[],
    question_count: r.question_count,
    graded_count: r.graded_count,
    full_audio_url: mediaUrl(r.full_audio_id),
  }));
}

function parseSkill(value: string | null): Skill | null {
  if (value === null) return null;
  if (value === 'LC' || value === 'RC') return value;
  throw new HttpError(400, "Tham số skill phải là 'LC' hoặc 'RC'.");
}

/** GET /api/lessons?skill=LC|RC — các lesson, mỗi lesson kèm các bộ đề của nó. */
export function listLessons(ctx: AuthCtx): Response {
  const skill = parseSkill(ctx.url.searchParams.get('skill'));

  // ?1 IS NULL: không truyền skill thì lấy cả LC lẫn RC.
  const lessons = db
    .query<{ id: string; skill: Skill; number: number; title: string; parts_json: string }>(
      'SELECT id, skill, number, title, parts_json FROM lessons WHERE ?1 IS NULL OR skill = ?1 ORDER BY skill, number',
    )
    .all(skill);
  const sets = querySets('?1 IS NULL OR s.skill = ?1', skill);

  const byLesson = new Map<string, LessonWithSets>();
  const result: LessonsResponse = { lessons: [], other_sets: [] };
  for (const l of lessons) {
    const lesson: LessonWithSets = {
      id: l.id,
      skill: l.skill,
      number: l.number,
      title: l.title,
      parts: JSON.parse(l.parts_json) as number[],
      sets: [],
    };
    byLesson.set(l.id, lesson);
    result.lessons.push(lesson);
  }
  for (const s of sets) {
    const lesson = s.lesson_id ? byLesson.get(s.lesson_id) : undefined;
    if (lesson) lesson.sets.push(s);
    else result.other_sets.push(s);     // vd BTVN Reading chưa gắn lesson
  }
  return json(result);
}

/**
 * GET /api/lessons/:id — một lesson: các bộ đề, phần lý thuyết, video/slide.
 * Lý thuyết là Markdown (bảng nhập lesson_sections); media chỉ lấy file 'ok'.
 */
export function getLesson(ctx: AuthCtx): Response {
  const lessonId = ctx.params.id;
  if (!isContentId(lessonId)) throw new HttpError(404, 'Không có lesson này.');
  const l = db
    .query<{ id: string; skill: Skill; number: number; title: string; parts_json: string }>(
      'SELECT id, skill, number, title, parts_json FROM lessons WHERE id = ?',
    )
    .get(lessonId);
  if (!l) throw new HttpError(404, 'Không có lesson này.');

  const lesson: LessonWithSets = {
    id: l.id,
    skill: l.skill,
    number: l.number,
    title: l.title,
    parts: JSON.parse(l.parts_json) as number[],
    sets: querySets('s.lesson_id = ?', lessonId),
  };
  const sections = db
    .query<LessonSection>(
      'SELECT position, title, body_md FROM lesson_sections WHERE lesson_id = ? ORDER BY position',
    )
    .all(lessonId);
  const media = db
    .query<{ media_id: string; kind: LessonMedia['kind']; title: string; duration_sec: number | null }>(
      `SELECT lm.media_id, m.kind, lm.title, m.duration_sec
       FROM lesson_media lm
       JOIN media_files m ON m.id = lm.media_id AND m.status = 'ok'
       WHERE lm.lesson_id = ?
       ORDER BY lm.position`,
    )
    .all(lessonId)
    .map((m): LessonMedia => ({
      kind: m.kind,
      title: m.title,
      url: mediaUrl(m.media_id) as string,
      duration_sec: m.duration_sec,
    }));
  const result: LessonDetail = { lesson, sections, media };
  return json(result);
}

interface QuestionRow {
  id: string;
  position: number;
  display_label: string;
  part: number;
  group_id: string | null;
  stem: string | null;
  stem_vi: string | null;
  correct: Choice | null;
  explanation_md: string | null;
  audio_id: string | null;
  image_id: string | null;
  video_id: string | null;
}

interface GroupRow {
  id: string;
  part: number;
  transcript_json: string | null;
  passages_json: string | null;
  translation_vi: string | null;
  audio_id: string | null;
  image_id: string | null;
}

/** GET /api/sets/:id — một bộ đề đầy đủ: câu hỏi, lựa chọn, đáp án, lời giải, nhóm. */
export function getSet(ctx: AuthCtx): Response {
  const setId = ctx.params.id;
  if (!isContentId(setId)) throw new HttpError(404, 'Không có bộ đề này.');
  const [set] = querySets('s.id = ?', setId);
  if (!set) throw new HttpError(404, 'Không có bộ đề này.');

  // 1. Câu hỏi theo thứ tự trên đề. Mỗi cột media JOIN riêng để chỉ lấy file 'ok'.
  const questionRows = db
    .query<QuestionRow>(
      `SELECT q.id, sq.position, sq.display_label, q.part, q.group_id, q.stem, q.stem_vi,
              q.correct, q.explanation_md,
              ma.id AS audio_id, mi.id AS image_id, mv.id AS video_id
       FROM set_questions sq
       JOIN questions q ON q.id = sq.question_id
       LEFT JOIN media_files ma ON ma.id = q.audio_id AND ma.status = 'ok'
       LEFT JOIN media_files mi ON mi.id = q.image_id AND mi.status = 'ok'
       LEFT JOIN media_files mv ON mv.id = q.video_id AND mv.status = 'ok'
       WHERE sq.set_id = ?
       ORDER BY sq.position`,
    )
    .all(setId);

  // 2. Lựa chọn A–D của mọi câu trong bộ, gom theo câu.
  const optionRows = db
    .query<QuestionOption & { question_id: string }>(
      `SELECT o.question_id, o.label, o.text, o.text_vi, o.analysis_vi
       FROM question_options o
       JOIN set_questions sq ON sq.question_id = o.question_id
       WHERE sq.set_id = ?
       ORDER BY o.question_id, o.label`,
    )
    .all(setId);
  const optionsByQuestion = new Map<string, QuestionOption[]>();
  for (const { question_id, ...option } of optionRows) {
    const list = optionsByQuestion.get(question_id) ?? [];
    list.push(option);
    optionsByQuestion.set(question_id, list);
  }

  const questions: Question[] = questionRows.map((q) => ({
    id: q.id,
    position: q.position,
    display_label: q.display_label,
    part: q.part,
    group_id: q.group_id,
    stem: q.stem,
    stem_vi: q.stem_vi,
    options: optionsByQuestion.get(q.id) ?? [],
    correct: q.correct,
    explanation_md: q.explanation_md,
    audio_url: mediaUrl(q.audio_id),
    image_url: mediaUrl(q.image_id),
    video_url: mediaUrl(q.video_id),
  }));

  // 3. Nhóm (hội thoại / đoạn văn) mà các câu trỏ tới, xếp theo câu đầu tiên của nhóm.
  const groupRows = db
    .query<GroupRow>(
      `SELECT g.id, g.part, g.transcript_json, g.passages_json, g.translation_vi,
              ma.id AS audio_id, mi.id AS image_id
       FROM question_groups g
       JOIN questions q ON q.group_id = g.id
       JOIN set_questions sq ON sq.question_id = q.id
       LEFT JOIN media_files ma ON ma.id = g.audio_id AND ma.status = 'ok'
       LEFT JOIN media_files mi ON mi.id = g.image_id AND mi.status = 'ok'
       WHERE sq.set_id = ?
       GROUP BY g.id
       ORDER BY MIN(sq.position)`,
    )
    .all(setId);
  const groups: QuestionGroup[] = groupRows.map((g) => ({
    id: g.id,
    part: g.part,
    transcript: g.transcript_json ? (JSON.parse(g.transcript_json) as TranscriptTurn[]) : null,
    passages: g.passages_json ? (JSON.parse(g.passages_json) as Passage[]) : null,
    translation_vi: g.translation_vi,
    audio_url: mediaUrl(g.audio_id),
    image_url: mediaUrl(g.image_id),
  }));

  const result: SetDetail = { set, questions, groups };
  return json(result);
}

// ---------------------------------------------------------------------------
// Từ vựng
// ---------------------------------------------------------------------------

const VOCAB_LIST_SQL = `
  SELECT l.id, l.name, l.quizlet_url, l.lesson_id, l.set_id, COUNT(e.id) AS entry_count
  FROM vocab_lists l
  LEFT JOIN vocab_entries e ON e.list_id = l.id`;

/** GET /api/vocab/lists */
export function listVocabLists(_ctx: AuthCtx): Response {
  const lists = db.query<VocabList>(`${VOCAB_LIST_SQL} GROUP BY l.id`).all();
  // Sắp "tự nhiên" theo số: BTVN 2 đứng trước BTVN 10 (SQL sắp chữ thì 10 trước 2).
  lists.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  const result: VocabListsResponse = { lists };
  return json(result);
}

/** GET /api/vocab/lists/:id — các từ, kèm hộp Leitner của người đang đăng nhập. */
export function getVocabList(ctx: AuthCtx): Response {
  const listId = ctx.params.id;
  if (!isContentId(listId)) throw new HttpError(404, 'Không có danh sách từ này.');
  const list = db.query<VocabList>(`${VOCAB_LIST_SQL} WHERE l.id = ? GROUP BY l.id`).get(listId);
  if (!list) throw new HttpError(404, 'Không có danh sách từ này.');

  const entries = db
    .query<VocabEntry>(
      `SELECT e.id, e.position, e.term, e.pos, e.ipa, e.meaning_vi, r.box, r.due_at
       FROM vocab_entries e
       LEFT JOIN vocab_reviews r ON r.entry_id = e.id AND r.user_id = ?
       WHERE e.list_id = ?
       ORDER BY e.position`,
    )
    .all(ctx.user.id, listId);
  const result: VocabListDetail = { list, entries };
  return json(result);
}
