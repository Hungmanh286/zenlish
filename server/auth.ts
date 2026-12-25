/**
 * Đăng nhập, đăng xuất, phiên (session).
 *
 * Cách làm: đăng nhập đúng thì server sinh một token ngẫu nhiên 32 byte, gửi
 * cho trình duyệt trong cookie `zl_session`, và lưu SHA-256 của token vào
 * bảng sessions. Mỗi request sau, trình duyệt tự gửi cookie; server băm lại
 * và tra bảng để biết là ai.
 *
 * Vì sao lưu bản băm chứ không lưu token: ai đọc được file DB (bản sao lưu,
 * máy bị lộ) cũng không dùng được để đăng nhập. Token đủ ngẫu nhiên nên
 * SHA-256 là đủ, không cần thuật toán chậm như với mật khẩu.
 */
import { createHash, randomBytes } from 'node:crypto';
import type { MeResponse, OkResponse, User } from '../src/lib/api';
import { db } from './db';
import { type AuthCtx, type PublicCtx, HttpError, errorJson, json, readJson } from './http';

export const SESSION_COOKIE = 'zl_session';
const SESSION_DAYS = 30;

// ---------------------------------------------------------------------------
// Giới hạn đăng nhập sai, đếm trong RAM (khởi động lại server là xoá):
//   - 5 lần sai / phút cho mỗi cặp (IP, tên đăng nhập): chặn dò mật khẩu của một người;
//   - 50 lần sai / phút cho mỗi IP: chặn một máy thử lần lượt nhiều tên khác nhau
//     (mỗi lần thử tốn CPU vì argon2 cố ý chạy chậm). Để rộng vì cả lớp học có thể
//     dùng chung một IP (wifi trung tâm).
//
// Mỗi lần thử bị tính là "sai" NGAY TỪ ĐẦU, đúng mật khẩu thì mới trừ lại.
// Nếu đợi kiểm tra mật khẩu xong mới đếm, gửi 100 request cùng lúc sẽ lọt qua
// hết bước kiểm tra trước khi request đầu tiên kịp được đếm.
// ---------------------------------------------------------------------------

const WINDOW_MS = 60_000;
const MAX_PER_USER = 5;
const MAX_PER_IP = 50;
const failures = new Map<string, { count: number; firstAt: number }>();

/** Số giây phải chờ nếu `key` đã sai đủ `max` lần trong 1 phút; 0 = được thử. */
function retryAfterSec(key: string, max: number, now: number): number {
  const f = failures.get(key);
  if (!f || now - f.firstAt >= WINDOW_MS || f.count < max) return 0;
  return Math.ceil((f.firstAt + WINDOW_MS - now) / 1000);
}

function countFailure(key: string, now: number): void {
  const f = failures.get(key);
  if (!f || now - f.firstAt >= WINDOW_MS) failures.set(key, { count: 1, firstAt: now });
  else f.count += 1;
  // Bị dò hàng loạt tên khác nhau thì Map phình ra; dọn các mục đã hết hạn.
  if (failures.size > 10_000) {
    for (const [k, v] of failures) if (now - v.firstAt >= WINDOW_MS) failures.delete(k);
  }
}

/** Đăng nhập đúng: trả lại lần đã tính trước cho IP. */
function uncountFailure(key: string): void {
  const f = failures.get(key);
  if (f && f.count > 0) f.count -= 1;
}

// ---------------------------------------------------------------------------
// Token, cookie
// ---------------------------------------------------------------------------

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function sessionCookie(value: string, maxAgeSec: number): string {
  const parts = [
    `${SESSION_COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',         // JavaScript trên trang không đọc được cookie (chống lấy trộm qua XSS)
    'SameSite=Lax',     // trang khác không gửi kèm cookie khi POST sang đây (chống CSRF)
    `Max-Age=${maxAgeSec}`,
  ];
  // Secure = chỉ gửi qua HTTPS. Khi dev chạy http://localhost nên chỉ bật lúc production.
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}

function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

function createSession(userId: number): string {
  // Dọn phiên hết hạn mỗi lần có người đăng nhập: đơn giản, không cần tác vụ chạy nền.
  db.query("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();
  const token = randomBytes(32).toString('base64url');
  db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', ?))").run(
    hashToken(token),
    userId,
    `+${SESSION_DAYS} days`,
  );
  return token;
}

/** Người dùng của request này (theo cookie), hoặc null nếu chưa đăng nhập / phiên hết hạn. */
export function currentUser(req: Request): User | null {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  return db
    .query<User>(
      `SELECT u.id, u.username, u.name, u.email
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')`,
    )
    .get(hashToken(token));
}

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

// Chuỗi băm "giả" để so khi tên đăng nhập không tồn tại (xem login()).
const DUMMY_HASH = Bun.password.hash('zenlish-khong-phai-mat-khau-that', { algorithm: 'argon2id' });

/** POST /api/auth/login  body: {username, password} */
export async function login(ctx: PublicCtx): Promise<Response> {
  const body = await readJson(ctx.req);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) throw new HttpError(400, 'Cần nhập tên đăng nhập và mật khẩu.');
  if (username.length > 64 || password.length > 200) throw new HttpError(400, 'Tên đăng nhập hoặc mật khẩu quá dài.');

  const userKey = `${ctx.ip}|${username.toLowerCase()}`;
  const ipKey = ctx.ip;
  const now = Date.now();
  const wait = Math.max(retryAfterSec(userKey, MAX_PER_USER, now), retryAfterSec(ipKey, MAX_PER_IP, now));
  if (wait > 0) {
    return errorJson(429, `Sai quá nhiều lần. Thử lại sau ${wait} giây.`, { 'Retry-After': String(wait) });
  }
  // Tính là sai trước, trước cả bước chờ kiểm tra mật khẩu (xem giải thích ở đầu file).
  countFailure(userKey, now);
  countFailure(ipKey, now);

  const row = db
    .query<User & { password_hash: string }>(
      'SELECT id, username, name, email, password_hash FROM users WHERE username = ?',
    )
    .get(username);
  let ok = false;
  if (row) {
    ok = await Bun.password.verify(password, row.password_hash);
  } else {
    // Không có tài khoản này thì vẫn so với một chuỗi băm giả (kết quả bỏ đi):
    // thời gian trả lời như nhau, nên không đo được "tên này có tồn tại không".
    await Bun.password.verify(password, await DUMMY_HASH);
  }
  if (!row || !ok) {
    // Cùng một câu cho cả 2 trường hợp (sai tên / sai mật khẩu), cùng lý do như trên.
    throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu.');
  }

  // Đúng mật khẩu: xoá số lần sai của tên này, trả lại lần vừa tính cho IP.
  failures.delete(userKey);
  uncountFailure(ipKey);
  const token = createSession(row.id);
  const result: MeResponse = { user: { id: row.id, username: row.username, name: row.name, email: row.email } };
  return json(result, 200, { 'Set-Cookie': sessionCookie(token, SESSION_DAYS * 24 * 3600) });
}

/**
 * POST /api/auth/logout  body: {}
 * Không bắt buộc đang đăng nhập: phiên hết hạn rồi mà bấm "Đăng xuất" thì
 * vẫn trả 200 và xoá cookie, frontend không phải xử lý lỗi.
 * Vẫn đòi body JSON như mọi POST khác, để form của trang lạ không "đăng xuất hộ" được.
 */
export async function logout(ctx: PublicCtx): Promise<Response> {
  await readJson(ctx.req);
  const token = readCookie(ctx.req, SESSION_COOKIE);
  if (token) db.query('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  const result: OkResponse = { ok: true };
  return json(result, 200, { 'Set-Cookie': sessionCookie('', 0) });
}

/** GET /api/me — frontend gọi lúc mở trang để biết đã đăng nhập chưa. */
export function me(ctx: AuthCtx): Response {
  const result: MeResponse = { user: ctx.user };
  return json(result);
}
