/**
 * Chia bộ đề thành các "trang" (unit) để làm lần lượt:
 *   - câu đứng riêng (Part 1, 2, 5)          -> mỗi câu một trang
 *   - các câu cùng nhóm (Part 3, 4, 6, 7)    -> cả nhóm một trang, kèm audio/đoạn văn của nhóm
 */
import type { Question, QuestionGroup, SetDetail } from '../../lib/api';

export interface Unit {
  key: string;
  group: QuestionGroup | null;
  questions: Question[];
}

export function buildUnits(detail: SetDetail): Unit[] {
  const groupById = new Map(detail.groups.map((g) => [g.id, g]));
  const units: Unit[] = [];
  for (const q of detail.questions) {
    const last = units[units.length - 1];
    // Câu cùng nhóm với câu ngay trước -> thêm vào trang đó.
    if (q.group_id && last?.group?.id === q.group_id) {
      last.questions.push(q);
      continue;
    }
    units.push({
      key: q.id,
      group: q.group_id ? groupById.get(q.group_id) ?? null : null,
      questions: [q],
    });
  }
  return units;
}
