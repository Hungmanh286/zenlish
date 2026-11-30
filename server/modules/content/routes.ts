import { Router } from 'express';
import { BadRequest } from '../../shared/errors.ts';
import { getLesson, listLessons, listQuestions } from './repository.ts';

// API chỉ-đọc cho người học. Câu hỏi chỉ trả về khi đã xuất bản.
export const contentRouter = Router();

/**
 * Đọc một tham số dạng chuỗi. Trả undefined nếu không có.
 * Ném lỗi 400 nếu tham số bị lặp (?part=a&part=b), thay vì lặng lẽ bỏ qua bộ lọc.
 */
function stringParam(value: unknown, name: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value === '') throw new BadRequest(`Tham số ${name} không hợp lệ`);
  return value;
}

/** Chỉ nhận số nguyên không âm viết bằng chữ số ("12"), không nhận "", "1e0", "0x1". */
function idParam(value: unknown, name: string): number | undefined {
  const text = stringParam(value, name);
  if (text === undefined) return undefined;
  if (!/^\d+$/.test(text)) throw new BadRequest(`${name} phải là số nguyên`);
  return Number(text);
}

contentRouter.get('/lessons', (_req, res) => {
  res.json(listLessons());
});

contentRouter.get('/lessons/:id', (req, res) => {
  const lesson = getLesson(idParam(req.params.id, 'id')!);
  if (!lesson) {
    res.status(404).json({ error: 'Không tìm thấy bài học' });
    return;
  }
  res.json(lesson);
});

// GET /questions?part=Part 5&category=Word Form&lessonId=1
contentRouter.get('/questions', (req, res) => {
  res.json(
    listQuestions({
      part: stringParam(req.query.part, 'part'),
      category: stringParam(req.query.category, 'category'),
      lessonId: idParam(req.query.lessonId, 'lessonId'),
    }),
  );
});
