# 0002 — API trên SQLite, đăng nhập bằng tài khoản do admin cấp

- Ngày: 2026-12-24
- Trạng thái: đã làm phần server (GĐ4); frontend chưa chuyển sang dùng API

## Bối cảnh

- Nội dung đã nằm trong `db/zenlish.db` (xem [0001](0001-database.md)), nhưng web vẫn `import`
  JSON tĩnh (`src/data/lcBook.json`...) và lưu tiến độ trong `localStorage`.
- Tài liệu khoá học có bản quyền, chỉ dành cho học viên đã đăng ký. Bản build hiện tại nhúng
  toàn bộ nội dung vào file JS: ai có link là xem được hết.
- Cần: một API để frontend lấy nội dung, đăng nhập, và lưu tiến độ (bài làm, ôn từ vựng) lên server
  để học trên nhiều thiết bị.

## Quyết định

1. **Server chạy bằng Bun** (`server/`), chỉ dùng thứ có sẵn trong Bun:
   `bun:sqlite` (đọc/ghi DB), `Bun.serve` (HTTP), `Bun.password` (băm mật khẩu argon2id), `Bun.file` (gửi file).
   Không thêm dependency nào, kể cả `@types/bun`.
2. **Kiểu TypeScript cho Bun viết tay** trong `server/bun-env.d.ts`, chỉ khai báo các API đang dùng.
   Server có `server/tsconfig.json` riêng (strict, không có thư viện DOM); tsconfig gốc `exclude` thư mục
   `server/`. `npm run lint` chạy cả hai: `tsc --noEmit && tsc --noEmit -p server`.
   Lý do tách: tsconfig gốc là của frontend (có DOM, không strict); khai báo `bun:sqlite` ở đó thì
   frontend cũng "thấy" API server, dễ import nhầm.
3. **Kiểu dữ liệu của API viết một lần trong `src/lib/api.ts`**; server `import type` từ đó.
   Server trả sai hình dạng thì `npm run lint` báo lỗi, frontend và server không lệch nhau được.
4. **Mọi route cần đăng nhập**, trừ `POST /api/auth/login` và `POST /api/auth/logout`.
   Kiểm tra ở một chỗ duy nhất trong router (`server/index.ts`); route mới mặc định phải khai `auth: true`.
5. **Không có đăng ký công khai**: admin tạo tài khoản bằng `npm run user:create`
   (mật khẩu tự sinh và in ra một lần, hoặc đọc từ stdin; `--reset` để đặt lại và đăng xuất mọi thiết bị).
6. **Phiên đăng nhập lưu trong DB** (bảng `sessions`): cookie `zl_session` chứa token ngẫu nhiên 32 byte,
   DB chỉ lưu SHA-256 của token. Cookie `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` khi
   `NODE_ENV=production`, hết hạn sau 30 ngày. Đăng xuất = xoá dòng trong `sessions`.
7. **Chống dò mật khẩu**: tối đa 5 lần sai/phút cho mỗi cặp (IP, tên đăng nhập), đếm trong RAM.
   Sai tên hay sai mật khẩu đều trả cùng một câu và mất cùng thời gian (vẫn băm thử với chuỗi giả).
8. **Server tự chấm điểm** theo `questions.correct`, lưu `attempts` + `attempt_answers` (kèm `is_correct`
   tại thời điểm làm). Một lần nộp tính cho cả bộ đề: câu không gửi lên = bỏ trống = sai, để điểm các lần
   so được với nhau. Câu chưa có đáp án thì `is_correct = NULL`, không tính điểm (`graded` < `total`).
9. **Ôn từ vựng kiểu Leitner**: 5 hộp, nhớ thì lên 1 hộp, quên thì về hộp 1; hạn ôn sau 1/2/4/8/16 ngày.
10. **Media qua `/media/<id>`**: server tra `media_files.id`, chỉ phát file `status = 'ok'`, hỗ trợ
    HTTP Range (để tua audio/video), và từ chối mọi `local_path` (sau khi theo symlink) nằm ngoài
    `data-src/`, `data-build/`, `public/`. URL không bao giờ được ghép thành đường dẫn file.
11. **Chống CSRF**: cookie `SameSite=Lax` + mọi body POST phải là `Content-Type: application/json`
    (form của trang lạ không gửi được kiểu này, còn `fetch` từ trang lạ bị CORS chặn).
12. **Lỗi luôn có dạng** `{"error": "..."}` (tiếng Việt) với mã HTTP đúng (400, 401, 404, 405, 413, 415, 416, 429, 500).

## Thay đổi schema

- `users`: thêm `username` (`UNIQUE COLLATE NOCASE`) và `password_hash` (argon2id). Hai cột này bắt buộc
  để đăng nhập; `email` giữ như cũ, không bắt buộc.
- Thêm bảng `sessions (token_hash, user_id → users ON DELETE CASCADE, created_at, expires_at)`.
- `CREATE TABLE IF NOT EXISTS` không thêm cột vào bảng đã có, nên **DB build trước GĐ4 phải build lại**:
  `python3 tools/db/build.py --fresh` (được vì bảng `users` còn trống). Server tự kiểm tra và báo nếu DB
  còn schema cũ.
- Từ khi có học viên thật, `--fresh` bị từ chối (đúng như thiết kế ở 0001). Đổi schema về sau phải viết
  lệnh `ALTER TABLE` (migration), không build lại từ đầu được nữa.

## Danh sách API

| Phương thức | Đường dẫn | Việc |
|---|---|---|
| POST | `/api/auth/login` | `{username, password}` → `{user}` + cookie |
| POST | `/api/auth/logout` | xoá phiên, xoá cookie |
| GET | `/api/me` | người đang đăng nhập |
| GET | `/api/lessons?skill=LC\|RC` | lesson + bộ đề của từng lesson; `other_sets` = bộ không thuộc lesson nào |
| GET | `/api/sets/:id` | bộ đề đầy đủ: câu hỏi, lựa chọn, đáp án, lời giải, nhóm (hội thoại/đoạn văn), URL media |
| GET | `/api/vocab/lists` | các danh sách từ vựng |
| GET | `/api/vocab/lists/:id` | các từ, kèm hộp Leitner của người học |
| GET | `/api/vocab/reviews/due?list_id=&limit=` | từ đến hạn ôn |
| POST | `/api/vocab/reviews` | `{reviews: [{entry_id, remembered}]}` → hộp mới, hạn mới |
| POST | `/api/attempts` | `{set_id, answers: [{question_id, chosen, time_ms?}], started_at?}` → điểm tổng + từng part |
| GET | `/api/progress` | mỗi bộ đã làm: số lần, điểm gần nhất, điểm cao nhất |
| GET | `/media/*` | file media, có Range |

Kiểu chi tiết của từng response: `src/lib/api.ts`.

## Cách chạy (dev)

```bash
python3 tools/db/build.py --fresh            # chỉ lần đầu sau khi đổi schema (users còn trống)
npm run user:create -- an.nguyen "Nguyễn Văn An"   # in ra mật khẩu một lần
npm run server                               # API ở http://127.0.0.1:3001 (tự chạy lại khi sửa code)
npm run dev                                  # web ở http://localhost:3000; /api, /media được Vite chuyển sang 3001
```

Biến môi trường: `ZENLISH_DB` (file DB khác), `PORT` (mặc định 3001), `HOST` (mặc định 127.0.0.1),
`NODE_ENV=production` (bật cookie `Secure`).

Sau khi build lại DB bằng `--fresh` (file DB bị xoá và tạo mới) thì phải khởi động lại server.

## Phương án đã cân nhắc

- **Express trên Node**: `express` đã có sẵn trong `package.json` (từ template), nhưng `node:sqlite`
  vẫn còn là tính năng thử nghiệm (Node 24 in cảnh báo ExperimentalWarning) nên thực tế phải thêm
  `better-sqlite3` (cần biên dịch native), và thêm thư viện băm mật khẩu (`argon2`/`bcrypt`). Bun có sẵn cả hai.
- **Supabase** (Postgres + Auth + Storage): có sẵn đăng nhập, quản lý tài khoản. Bỏ vì thêm thư viện và
  tài khoản dịch vụ, tài liệu có bản quyền nằm trên dịch vụ ngoài, và phải chuyển dữ liệu từ SQLite.
  Vẫn chuyển được về sau: schema là SQL chuẩn.
- **Token JWT thay cho bảng sessions**: không cần tra DB mỗi request, nhưng không thu hồi được ngay
  (đăng xuất, đổi mật khẩu, khoá học viên). Lớp học nhỏ, tra DB mỗi request không đáng kể.
- **Framework router (Hono, Elysia)**: gọn hơn, nhưng là dependency mới và thêm "phép thuật" phải học.
  Router viết tay ~40 dòng là đủ cho 12 route.
- **Lưu phiên trong RAM**: đơn giản nhất nhưng khởi động lại server là mọi người bị đăng xuất.

## Hệ quả

- Cần Bun để chạy server (đã cài: `~/.bun/bin/bun`, bản 1.2.13). Frontend vẫn build bằng Vite/Node như cũ.
- Server và script nhập liệu (Python) dùng chung một file DB. Bật WAL nên đọc không bị chặn khi đang ghi;
  `busy_timeout` 5 giây khi hai bên cùng ghi.
- Giới hạn đăng nhập sai đếm trong RAM: khởi động lại server là reset; chạy nhiều tiến trình server thì
  mỗi tiến trình đếm riêng. Sau reverse proxy thì IP thấy được là của proxy (giới hạn thành theo tên đăng nhập).
- `GET /api/sets/:id` trả cả đáp án và lời giải (giống web hiện tại): server chấm điểm để lưu lịch sử
  đúng, không phải để chống gian lận.

## Việc còn lại

- Chuyển frontend sang `src/lib/api.ts` (màn đăng nhập, bỏ `import` JSON tĩnh, chuyển tiến độ từ `localStorage`).
- Ảnh trong `public/lc/` vẫn được Vite/hosting tĩnh phát cho bất kỳ ai, không qua đăng nhập. Muốn bảo vệ
  thì chuyển sang thư mục không công khai (vd `data-build/`) và chỉ phát qua `/media`.
- Khi đưa lên mạng: HTTPS + `NODE_ENV=production`, reverse proxy (Caddy/nginx) chuyển `/api`, `/media` vào
  Bun, sao lưu file DB định kỳ.
- Khoá tài khoản học viên đã hết khoá học (hiện chỉ đặt lại mật khẩu hoặc xoá hẳn user, xoá luôn tiến độ).
