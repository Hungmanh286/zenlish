import '../shared/env.ts'; // phải đứng đầu: nạp .env trước khi mở DB
import { migrate, transaction } from '../db/index.ts';
import { insertLessonIfMissing, insertQuestionIfMissing } from '../modules/content/repository.ts';
import { SUBMARINE_LESSONS } from '../../src/data/toeicCourseData.ts';

// Nạp nội dung khoá học có sẵn vào DB. Chỉ THÊM dòng còn thiếu, không ghi đè dòng đã có,
// nên chạy lại nhiều lần vẫn an toàn và không làm mất chỉnh sửa trong DB.
// Nội dung này đã được biên soạn sẵn nên vào thẳng trạng thái 'published'.

migrate();

const seenIds = new Set<number>();
let newLessons = 0;
let newQuestions = 0;

transaction(() => {
  SUBMARINE_LESSONS.forEach((lesson, lessonIndex) => {
    if (insertLessonIfMissing(lesson, lessonIndex)) newLessons++;
    lesson.questions.forEach((question, questionIndex) => {
      if (seenIds.has(question.id)) {
        throw new Error(`Trùng id câu hỏi ${question.id} (bài ${lesson.id})`);
      }
      seenIds.add(question.id);
      const inserted = insertQuestionIfMissing(question, {
        lessonId: lesson.id,
        position: questionIndex,
        status: 'published',
      });
      if (inserted) newQuestions++;
    });
  });
});

console.log(`[seed] thêm mới ${newLessons} bài học, ${newQuestions} câu hỏi (đã có sẵn thì bỏ qua)`);
