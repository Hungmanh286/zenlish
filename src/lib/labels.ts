/** Chữ hiển thị và định dạng dùng chung giữa các màn. */
import type { SetKind, Skill } from './api';

export const SKILL_LABEL: Record<Skill, string> = {
  LC: 'Listening',
  RC: 'Reading',
};

export const SET_KIND_LABEL: Record<SetKind, string> = {
  warmup: 'Khởi động',
  practice: 'Luyện tập',
  actual_test: 'Actual Test',
  homework: 'Bài tập về nhà',
  demo_test: 'Thi thử',
};

/** Giọng đọc trong lời thoại LC ('Cn' và 'Ca' đều là Canada). */
export const ACCENT_LABEL: Record<string, string> = {
  Am: 'Mỹ',
  Br: 'Anh',
  Au: 'Úc',
  Cn: 'Canada',
  Ca: 'Canada',
};

/** 7/10 -> 70. Tránh chia cho 0. */
export function percent(correct: number, total: number): number {
  return total > 0 ? Math.round((correct / total) * 100) : 0;
}

/**
 * Server lưu giờ UTC dạng 'YYYY-MM-DD HH:MM:SS' (không có múi giờ).
 * Thêm 'T' và 'Z' để trình duyệt hiểu đúng là UTC rồi đổi sang giờ máy người học.
 */
export function formatDateTime(utc: string): string {
  const d = new Date(utc.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return utc;
  return d.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

/** Màu nhận diện của từng kỹ năng (tên màu khai báo trong index.css). */
export const SKILL_COLOR: Record<Skill, { text: string; bg: string; soft: string }> = {
  LC: { text: 'text-lc', bg: 'bg-lc', soft: 'bg-lc-soft' },
  RC: { text: 'text-rc', bg: 'bg-rc', soft: 'bg-rc-soft' },
};

/** Chữ viết hoa có cách viết riêng, không hạ xuống chữ thường. */
const KEEP_CASE: Record<string, string> = { PART: 'Part', TOEIC: 'TOEIC', READING: 'Reading', PII: 'PII', 'V-ING': 'V-ing' };

/**
 * Giáo trình viết HOA nhiều tiêu đề, đọc rất mệt. Hạ các từ viết hoa về chữ thường:
 *   'ĐỘNG TỪ ĐẶC BIỆT (TO V, V-ING, PII)' -> 'Động từ đặc biệt (to V, V-ing, PII)'
 * Giữ nguyên từ 1 chữ cái (S, V) và từ có số (3K). Tiêu đề viết thường sẵn thì không đổi.
 */
export function tidyTitle(title: string): string {
  const letters = title.replace(/[^\p{L}]/gu, '');
  const upper = title.replace(/[^\p{Lu}]/gu, '');
  if (upper.length < letters.length * 0.3) return title;
  const lowered = title.replace(/[\p{L}\d][\p{L}\d-]*/gu, (word) => {
    if (KEEP_CASE[word]) return KEEP_CASE[word];
    const isUpper = word.length > 1 && !/\d/.test(word) && word === word.toUpperCase();
    return isUpper ? word.toLowerCase() : word;
  });
  // Viết hoa lại chữ đầu, bỏ qua phần đánh số '3. ' hay 'B. '.
  return lowered.replace(/^((?:\d+|\p{Lu})\.\s+)?(\p{L})/u, (_, num = '', first) => num + first.toUpperCase());
}

/** [1, 2] -> 'Part 1 và 2'; [5, 6, 7] -> 'Part 5, 6 và 7'. */
export function partsLabel(parts: number[]): string {
  if (parts.length < 2) return `Part ${parts.join('')}`;
  return `Part ${parts.slice(0, -1).join(', ')} và ${parts[parts.length - 1]}`;
}

/** 'Lesson 3 – Actual Test 1' -> 'Actual Test 1' (dùng ở chỗ đã biết đang ở lesson nào). */
export function shortSetTitle(title: string): string {
  return title.replace(/^Lesson \d+ – /, '');
}
