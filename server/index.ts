/**
 * Server API của Zenlish (chạy bằng Bun): `npm run server` (cổng 3001).
 *
 * File này chỉ làm "tổng đài": nhận request, tìm route khớp, kiểm tra đăng
 * nhập, gọi hàm xử lý và đổi lỗi thành JSON. Việc thật nằm ở các file khác:
 *   auth.ts      đăng nhập / đăng xuất / phiên
 *   content.ts   lesson, bộ đề, câu hỏi, từ vựng (chỉ đọc)
 *   progress.ts  nộp bài, tiến độ, ôn từ vựng
 *   media.ts     phát file audio/ảnh/video
 *   admin.ts     nạp và xem tài liệu thô (API quản trị, bảo vệ bằng X-Admin-Token)
 *
 * Khi dev, Vite (cổng 3000) chuyển /api và /media sang đây (xem vite.config.ts),
 * nên trình duyệt thấy mọi thứ cùng một địa chỉ và cookie hoạt động bình thường.
 */
import * as admin from './admin';
import * as auth from './auth';
import * as content from './content';
import { DB_PATH } from './db';
import { type AuthCtx, type PublicCtx, HttpError, errorJson } from './http';
import { serveMedia } from './media';
import * as progress from './progress';

// ---------------------------------------------------------------------------
// Bảng route. Mặc định mọi route cần đăng nhập (`auth: true`): nội dung khoá
// học có bản quyền, chỉ học viên được xem. Chỉ đăng nhập/đăng xuất là mở.
// Route `auth: 'admin'` không dùng phiên đăng nhập mà đòi header X-Admin-Token.
//
// Đường dẫn: ':id' là một đoạn bất kỳ (vd /api/sets/L3-EX), '*' ở cuối là
// "phần còn lại" (vd /media/lc/a.jpg -> '*' = 'lc/a.jpg').
// ---------------------------------------------------------------------------

type Route =
  | { method: string; path: string; auth: false | 'admin'; handler: (ctx: PublicCtx) => Response | Promise<Response> }
  | { method: string; path: string; auth: true; handler: (ctx: AuthCtx) => Response | Promise<Response> };

const routes: Route[] = [
  { method: 'POST', path: '/api/auth/login', auth: false, handler: auth.login },
  { method: 'POST', path: '/api/auth/logout', auth: false, handler: auth.logout },
  { method: 'GET', path: '/api/me', auth: true, handler: auth.me },

  { method: 'GET', path: '/api/lessons', auth: true, handler: content.listLessons },
  { method: 'GET', path: '/api/lessons/:id', auth: true, handler: content.getLesson },
  { method: 'GET', path: '/api/sets/:id', auth: true, handler: content.getSet },
  { method: 'GET', path: '/api/vocab/lists', auth: true, handler: content.listVocabLists },
  { method: 'GET', path: '/api/vocab/lists/:id', auth: true, handler: content.getVocabList },

  { method: 'GET', path: '/api/vocab/reviews/due', auth: true, handler: progress.dueReviews },
  { method: 'POST', path: '/api/vocab/reviews', auth: true, handler: progress.submitReviews },
  { method: 'POST', path: '/api/attempts', auth: true, handler: progress.submitAttempt },
  { method: 'GET', path: '/api/progress', auth: true, handler: progress.getProgress },

  { method: 'GET', path: '/media/*', auth: true, handler: serveMedia },

  { method: 'POST', path: '/api/admin/raw-documents/text', auth: 'admin', handler: admin.addText },
  { method: 'POST', path: '/api/admin/raw-documents/file', auth: 'admin', handler: admin.addFile },
  { method: 'GET', path: '/api/admin/raw-documents', auth: 'admin', handler: admin.list },
  { method: 'GET', path: '/api/admin/raw-documents/:id', auth: 'admin', handler: admin.get },
  { method: 'GET', path: '/api/admin/raw-documents/:id/content', auth: 'admin', handler: admin.download },
];

/** Giải mã '%20' -> ' '... ; chuỗi mã hoá hỏng (vd '%E0') thì báo 400 thay vì lỗi 500. */
function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    throw new HttpError(400, 'Đường dẫn không hợp lệ.');
  }
}

/** So đường dẫn với mẫu của route. Khớp thì trả về các biến, không khớp thì null. */
function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -1);              // '/media/'
    return pathname.startsWith(prefix) ? { '*': decode(pathname.slice(prefix.length)) } : null;
  }
  const want = pattern.split('/');
  const got = pathname.split('/');
  if (want.length !== got.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(':')) params[want[i].slice(1)] = decode(got[i]);
    else if (want[i] !== got[i]) return null;
  }
  return params;
}

async function route(req: Request, url: URL, ip: string): Promise<Response> {
  let pathExists = false;
  for (const r of routes) {
    const params = matchPath(r.path, url.pathname);
    if (!params) continue;
    pathExists = true;
    if (r.method !== req.method) continue;

    const ctx: PublicCtx = { req, url, params, ip };
    if (r.auth === 'admin') {
      admin.requireAdmin(req);
      return r.handler(ctx);
    }
    if (!r.auth) return r.handler(ctx);
    // Kiểm tra đăng nhập ở MỘT chỗ này, không để từng route tự nhớ mà kiểm tra.
    const user = auth.currentUser(req);
    if (!user) return errorJson(401, 'Bạn cần đăng nhập.');
    return r.handler({ ...ctx, user });
  }
  // Có đường dẫn nhưng sai phương thức (vd GET /api/attempts) -> 405, không có -> 404.
  return pathExists ? errorJson(405, 'Phương thức không được hỗ trợ.') : errorJson(404, 'Không tìm thấy.');
}

/**
 * IP của người dùng (để giới hạn đăng nhập sai, xem auth.ts).
 * Sau reverse proxy thì kết nối nào cũng tới từ IP của proxy, nên lấy IP thật ở header
 * X-Real-IP do proxy ghi. Chỉ tin header khi TRUST_PROXY=1: nếu ai cũng gọi thẳng được
 * server này thì họ tự đặt header để né giới hạn.
 */
function clientIp(req: Request, server: Bun.Server): string {
  const forwarded = process.env.TRUST_PROXY === '1' ? req.headers.get('x-real-ip') : null;
  return forwarded || server.requestIP(req)?.address || 'unknown';
}

async function handle(req: Request, server: Bun.Server): Promise<Response> {
  const started = performance.now();
  const url = new URL(req.url);
  let res: Response;
  try {
    res = await route(req, url, clientIp(req, server));
  } catch (err) {
    if (err instanceof HttpError) {
      res = errorJson(err.status, err.message);
    } else {
      // Bug: ghi log đầy đủ cho mình xem, nhưng chỉ trả câu chung cho người dùng.
      console.error(err);
      res = errorJson(500, 'Lỗi máy chủ.');
    }
  }
  // Chỉ log phương thức + đường dẫn + mã: không log body (có mật khẩu) hay cookie (có token).
  console.log(`${req.method} ${url.pathname} ${res.status} ${(performance.now() - started).toFixed(0)}ms`);
  return res;
}

const port = Number(process.env.PORT ?? 3001);
// Mặc định chỉ nghe trên máy này; Vite (hoặc reverse proxy khi lên mạng) chuyển request vào.
const hostname = process.env.HOST ?? '127.0.0.1';
// Giới hạn chung ở tầng Bun, rộng vừa đủ cho upload tài liệu thô. Mỗi route còn
// giới hạn chặt hơn khi đọc body (readJson, readBytes trong http.ts).
const server = Bun.serve({ port, hostname, fetch: handle, maxRequestBodySize: admin.MAX_REQUEST_BYTES });
console.log(`Zenlish API: http://${hostname}:${server.port}  (DB: ${DB_PATH})`);
