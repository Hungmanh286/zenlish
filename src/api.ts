import type { Lesson } from './types';

// Nơi duy nhất frontend gọi backend. Đường dẫn /api được Vite chuyển tiếp sang server
// (xem `server.proxy` trong vite.config.ts), nên không cần ghi cứng địa chỉ server ở đây.

export async function fetchLessons(): Promise<Lesson[]> {
  const res = await fetch('/api/lessons');
  if (!res.ok) throw new Error(`API trả về lỗi ${res.status}`);
  return res.json();
}
