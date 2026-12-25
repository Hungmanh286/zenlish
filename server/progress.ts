/**
 * Tiến độ người học: nộp bài (chấm điểm), xem tiến độ, ôn từ vựng.
 *
 * Server tự chấm theo cột questions.correct trong DB, không tin điểm do
 * trình duyệt gửi lên. Kết quả đúng/sai lưu lại tại thời điểm làm bài
 * (attempt_answers.is_correct), nên sau này sửa đáp án thì lịch sử cũ vẫn giữ nguyên.
 */
import type {
  AnswerResult,
  AttemptResult,
  Choice,
  DueReview,
  DueReviewsResponse,
  PartScore,
  ProgressResponse,
  ReviewResult,
  SetProgress,
  Skill,
  SubmitReviewsResponse,
} from '../src/lib/api';
import { db } from './db';
import { type AuthCtx, HttpError, isChoice, isContentId, isObject, isPositiveInt, json, readJson } from './http';

// ---------------------------------------------------------------------------
// Nộp bài
// ---------------------------------------------------------------------------

const MAX_TIME_MS = 3 * 3600 * 1000;    // 1 câu làm quá 3 tiếng thì chắc là số sai

/** Thời gian làm 1 câu (mili-giây): số nguyên, không âm, không quá 3 tiếng. */
function isTimeMs(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= MAX_TIME_MS;
}

// ISO 8601 có ghi múi giờ, vd '2026-12-24T08:00:00.000Z' (kết quả của Date.toISOString()).
// Bắt buộc có múi giờ: thiếu thì new Date() hiểu theo giờ của máy chủ, dễ lệch 7 tiếng.
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Đổi started_at (do trình duyệt gửi) sang dạng lưu trong DB: 'YYYY-MM-DD HH:MM:SS' giờ UTC.
 * Sai định dạng -> 400 (lỗi code frontend). Đúng định dạng nhưng vô lý (ở tương lai, hoặc
 * cách đây hơn 24 giờ, vd để tab mở qua đêm) -> bỏ qua (null), vẫn lưu bài làm:
 * mất bài vừa làm chỉ vì đồng hồ thì tệ hơn là mất thông tin thời gian.
 */
function parseStartedAt(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !ISO_WITH_ZONE.test(value) || Number.isNaN(Date.parse(value))) {
    throw new HttpError(400, "started_at phải là thời điểm ISO 8601 có múi giờ, vd '2026-12-24T08:00:00Z'.");
  }
  const t = Date.parse(value);
  const now = Date.now();
  if (t > now + 60_000 || t < now - 24 * 3600 * 1000) return null;   // cho lệch đồng hồ 1 phút
  return new Date(t).toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * POST /api/attempts
 * body: {set_id, answers: [{question_id, chosen: 'A'|'B'|'C'|'D'|null, time_ms?}], started_at?}
 *
 * Một lần nộp = cả bộ đề: câu không gửi lên được lưu là bỏ trống (tính sai),
 * giống thi thật, để điểm các lần làm so được với nhau.
 */
export async function submitAttempt(ctx: AuthCtx): Promise<Response> {
  const body = await readJson(ctx.req);
  const setId = body.set_id;
  if (!isContentId(setId)) throw new HttpError(400, 'Thiếu hoặc sai set_id.');
  if (!Array.isArray(body.answers) || body.answers.length > 500) {
    throw new HttpError(400, 'answers phải là một mảng (tối đa 500 câu).');
  }
  const startedAt = parseStartedAt(body.started_at);

  // Câu của bộ đề kèm đáp án đúng, theo thứ tự trên đề.
  const questions = db
    .query<{ id: string; part: number; correct: Choice | null }>(
      `SELECT q.id, q.part, q.correct
       FROM set_questions sq JOIN questions q ON q.id = sq.question_id
       WHERE sq.set_id = ?
       ORDER BY sq.position`,
    )
    .all(setId);
  if (questions.length === 0) {
    const exists = db.query('SELECT 1 FROM question_sets WHERE id = ?').get(setId) !== null;
    throw exists ? new HttpError(400, 'Bộ đề này chưa có câu hỏi.') : new HttpError(404, 'Không có bộ đề này.');
  }
  const inSet = new Set(questions.map((q) => q.id));

  // Kiểm tra từng câu trả lời gửi lên.
  const submitted = new Map<string, { chosen: Choice | null; time_ms: number | null }>();
  body.answers.forEach((a: unknown, i: number) => {
    if (!isObject(a)) throw new HttpError(400, `answers[${i}] phải là object.`);
    const qid = a.question_id;
    if (typeof qid !== 'string' || !inSet.has(qid)) {
      throw new HttpError(400, `answers[${i}].question_id không thuộc bộ đề ${setId}.`);
    }
    if (submitted.has(qid)) throw new HttpError(400, `Câu ${qid} bị gửi 2 lần.`);
    const chosen = a.chosen ?? null;
    if (chosen !== null && !isChoice(chosen)) throw new HttpError(400, `answers[${i}].chosen phải là A, B, C, D hoặc null.`);
    const time = a.time_ms ?? null;
    if (time !== null && !isTimeMs(time)) {
      throw new HttpError(400, `answers[${i}].time_ms phải là số nguyên mili-giây hợp lệ.`);
    }
    submitted.set(qid, { chosen, time_ms: time });
  });

  // Chấm: câu chưa có đáp án (correct NULL) thì is_correct = null, không tính điểm.
  const answers: (AnswerResult & { time_ms: number | null })[] = questions.map((q) => {
    const s = submitted.get(q.id);
    const chosen = s?.chosen ?? null;
    return {
      question_id: q.id,
      chosen,
      correct: q.correct,
      is_correct: q.correct === null ? null : chosen === q.correct,
      time_ms: s?.time_ms ?? null,
    };
  });

  // Điểm từng part.
  const parts = new Map<number, PartScore>();
  questions.forEach((q, i) => {
    const p = parts.get(q.part) ?? { part: q.part, correct: 0, graded: 0, total: 0 };
    p.total += 1;
    if (answers[i].is_correct !== null) p.graded += 1;
    if (answers[i].is_correct === true) p.correct += 1;
    parts.set(q.part, p);
  });
  const partScores = [...parts.values()].sort((a, b) => a.part - b.part);
  const score = partScores.reduce((sum, p) => sum + p.correct, 0);
  const graded = partScores.reduce((sum, p) => sum + p.graded, 0);

  // Ghi bài làm + từng câu trong 1 transaction: hoặc lưu đủ cả, hoặc không lưu gì.
  const save = db.transaction(() => {
    const { lastInsertRowid } = db
      .query(
        `INSERT INTO attempts (user_id, set_id, started_at, finished_at, score)
         VALUES (?, ?, COALESCE(?, datetime('now')), datetime('now'), ?)`,
      )
      .run(ctx.user.id, setId, startedAt, score);
    const attemptId = Number(lastInsertRowid);
    const insert = db.query(
      'INSERT INTO attempt_answers (attempt_id, question_id, chosen, is_correct, time_ms) VALUES (?, ?, ?, ?, ?)',
    );
    for (const a of answers) {
      // SQLite không có kiểu boolean: lưu 1/0, NULL = không chấm.
      const isCorrect = a.is_correct === null ? null : a.is_correct ? 1 : 0;
      insert.run(attemptId, a.question_id, a.chosen, isCorrect, a.time_ms);
    }
    return attemptId;
  });
  const attemptId = save();

  const result: AttemptResult = {
    attempt_id: attemptId,
    set_id: setId,
    score,
    graded,
    total: questions.length,
    parts: partScores,
    answers: answers.map(({ time_ms: _time, ...a }) => a),
  };
  return json(result, 201);
}

// ---------------------------------------------------------------------------
// Tiến độ
// ---------------------------------------------------------------------------

/** GET /api/progress — mỗi bộ đã làm: số lần làm, điểm lần gần nhất, điểm cao nhất. */
export function getProgress(ctx: AuthCtx): Response {
  // Lấy mọi lần làm (đã nộp) theo thứ tự thời gian rồi gom bằng JS: dễ đọc hơn
  // một câu SQL nhiều tầng, và mỗi người chỉ có vài trăm lần làm.
  // `graded` = số câu được chấm của lần làm đó (đáp án có thể được bổ sung về sau).
  const rows = db
    .query<{ set_id: string; skill: Skill; title: string; score: number; graded: number; finished_at: string }>(
      `SELECT a.set_id, s.skill, s.title, a.score, a.finished_at,
              (SELECT COUNT(*) FROM attempt_answers aa
               WHERE aa.attempt_id = a.id AND aa.is_correct IS NOT NULL) AS graded
       FROM attempts a JOIN question_sets s ON s.id = a.set_id
       WHERE a.user_id = ? AND a.finished_at IS NOT NULL
       ORDER BY a.finished_at, a.id`,
    )
    .all(ctx.user.id);

  const bySet = new Map<string, SetProgress>();
  for (const r of rows) {
    const p = bySet.get(r.set_id);
    if (!p) {
      bySet.set(r.set_id, {
        set_id: r.set_id,
        skill: r.skill,
        title: r.title,
        attempts: 1,
        last_score: r.score,
        last_graded: r.graded,
        last_finished_at: r.finished_at,
        best_score: r.score,
        best_graded: r.graded,
      });
      continue;
    }
    p.attempts += 1;
    // Duyệt theo thời gian tăng dần nên dòng sau luôn là "lần gần nhất".
    p.last_score = r.score;
    p.last_graded = r.graded;
    p.last_finished_at = r.finished_at;
    // "Cao nhất" = nhiều câu đúng nhất (bằng nhau thì lấy lần sau). Số câu được chấm
    // của một bộ chỉ đổi khi bổ sung đáp án, nên so số câu đúng là đủ, không cần so tỉ lệ.
    if (r.score >= p.best_score) {
      p.best_score = r.score;
      p.best_graded = r.graded;
    }
  }

  const sets = [...bySet.values()].sort((a, b) => b.last_finished_at.localeCompare(a.last_finished_at));
  const result: ProgressResponse = { sets };
  return json(result);
}

// ---------------------------------------------------------------------------
// Ôn từ vựng kiểu hộp Leitner
//
// Mỗi từ nằm trong 1 trong 5 hộp. Nhớ -> lên hộp trên (tối đa 5), quên -> về
// hộp 1. Hộp càng cao thì càng lâu mới phải ôn lại.
//
// Từ chưa ôn lần nào thì chưa có dòng trong vocab_reviews, nên KHÔNG có trong
// /due. Học từ mới: frontend lấy danh sách qua /api/vocab/lists/:id (từ có
// box = null là từ mới), gửi kết quả lên /api/vocab/reviews; khi đó từ được
// coi như đang ở hộp 1 và bắt đầu có lịch ôn.
// ---------------------------------------------------------------------------

/** Số ngày tới lần ôn sau, theo hộp: hộp 1 = 1 ngày, hộp 2 = 2 ngày, ... hộp 5 = 16 ngày. */
const REVIEW_INTERVAL_DAYS = [0, 1, 2, 4, 8, 16];
const MAX_REVIEWS_PER_REQUEST = 200;

/** GET /api/vocab/reviews/due?list_id=RC-BTVN1&limit=50 — các từ đã đến hạn ôn. */
export function dueReviews(ctx: AuthCtx): Response {
  const listId = ctx.url.searchParams.get('list_id');
  if (listId !== null && !isContentId(listId)) throw new HttpError(400, 'list_id không hợp lệ.');
  const limitParam = ctx.url.searchParams.get('limit');
  const limit = limitParam === null ? 50 : Number(limitParam);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_REVIEWS_PER_REQUEST) {
    throw new HttpError(400, `limit phải là số nguyên từ 1 đến ${MAX_REVIEWS_PER_REQUEST}.`);
  }

  // ?2 IS NULL: không truyền list_id thì lấy mọi danh sách.
  const FROM = `
    FROM vocab_reviews r JOIN vocab_entries e ON e.id = r.entry_id
    WHERE r.user_id = ?1 AND r.due_at <= datetime('now') AND (?2 IS NULL OR e.list_id = ?2)`;
  const reviews = db
    .query<DueReview>(
      `SELECT r.entry_id, e.list_id, e.term, e.pos, e.ipa, e.meaning_vi, r.box, r.due_at
       ${FROM}
       ORDER BY r.due_at, r.entry_id
       LIMIT ?3`,
    )
    .all(ctx.user.id, listId, limit);
  const total = db.query<{ n: number }>(`SELECT COUNT(*) AS n ${FROM}`).get(ctx.user.id, listId);

  const result: DueReviewsResponse = { reviews, total_due: total?.n ?? 0 };
  return json(result);
}

/** POST /api/vocab/reviews  body: {reviews: [{entry_id, remembered}]} */
export async function submitReviews(ctx: AuthCtx): Promise<Response> {
  const body = await readJson(ctx.req);
  const items = body.reviews;
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_REVIEWS_PER_REQUEST) {
    throw new HttpError(400, `reviews phải là mảng 1–${MAX_REVIEWS_PER_REQUEST} phần tử.`);
  }

  const seen = new Set<number>();
  const checked = items.map((item: unknown, i: number) => {
    if (!isObject(item) || !isPositiveInt(item.entry_id) || typeof item.remembered !== 'boolean') {
      throw new HttpError(400, `reviews[${i}] phải có dạng {entry_id: số, remembered: true/false}.`);
    }
    if (seen.has(item.entry_id)) throw new HttpError(400, `Từ ${item.entry_id} bị gửi 2 lần.`);
    seen.add(item.entry_id);
    if (db.query('SELECT 1 FROM vocab_entries WHERE id = ?').get(item.entry_id) === null) {
      throw new HttpError(400, `Không có từ với entry_id = ${item.entry_id}.`);
    }
    return { entryId: item.entry_id, remembered: item.remembered };
  });

  const save = db.transaction(() =>
    checked.map(({ entryId, remembered }): ReviewResult => {
      const current = db
        .query<{ box: number }>('SELECT box FROM vocab_reviews WHERE user_id = ? AND entry_id = ?')
        .get(ctx.user.id, entryId);
      const box = remembered ? Math.min((current?.box ?? 1) + 1, 5) : 1;
      // Có rồi thì cập nhật (upsert); RETURNING trả lại due_at do SQLite tính.
      const row = db
        .query<{ due_at: string }>(
          `INSERT INTO vocab_reviews (user_id, entry_id, box, due_at)
           VALUES (?, ?, ?, datetime('now', ?))
           ON CONFLICT (user_id, entry_id) DO UPDATE SET box = excluded.box, due_at = excluded.due_at
           RETURNING due_at`,
        )
        .get(ctx.user.id, entryId, box, `+${REVIEW_INTERVAL_DAYS[box]} days`);
      return { entry_id: entryId, box, due_at: row?.due_at ?? '' };
    }),
  );

  const result: SubmitReviewsResponse = { reviews: save() };
  return json(result);
}
