import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

/**
 * Chặn mọi request tới API quản trị nếu không kèm đúng mật khẩu trong header X-Admin-Token.
 * Mật khẩu đặt ở biến môi trường ADMIN_TOKEN (file .env).
 *
 * Vì sao cần dù server chỉ nghe trên máy này:
 * - `bun run dev` mở Vite ra mạng LAN và chuyển tiếp /api vào server, nên máy khác vẫn gọi tới được.
 * - Một trang web lạ mở trong trình duyệt có thể tự gửi request tới localhost. Trình duyệt không cho
 *   trang lạ gắn header tuỳ chỉnh như X-Admin-Token, nên yêu cầu header này chặn luôn kiểu tấn công đó.
 */
export const requireAdmin: RequestHandler = (req, res, next) => {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) {
    res.status(503).json({ error: 'API quản trị đang tắt: chưa đặt ADMIN_TOKEN trong file .env' });
    return;
  }
  const given = req.headers['x-admin-token'];
  if (typeof given !== 'string' || !sameSecret(given, expected)) {
    res.status(401).json({ error: 'Thiếu hoặc sai X-Admin-Token' });
    return;
  }
  next();
};

/** So sánh hai chuỗi bí mật với thời gian không phụ thuộc vào chỗ chúng khác nhau. */
function sameSecret(a: string, b: string): boolean {
  const digest = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}
