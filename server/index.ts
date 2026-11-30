import './shared/env.ts'; // phải đứng đầu: nạp .env trước khi các module khác đọc process.env
import express, { type ErrorRequestHandler } from 'express';
import { migrate } from './db/index.ts';
import { collectorsRouter } from './modules/collectors/routes.ts';
import { contentRouter } from './modules/content/routes.ts';
import { requireAdmin } from './shared/admin-auth.ts';
import { BadRequest } from './shared/errors.ts';

const PORT = Number(process.env.API_PORT ?? 3001);
// Chỉ nghe trên máy này; frontend gọi tới qua proxy của Vite.
const HOST = '127.0.0.1';

migrate();

const app = express();

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Mỗi module tự khai báo router của mình, ở đây chỉ gắn vào.
app.use('/api/admin', requireAdmin, collectorsRouter); // quản trị: nạp và xem tài liệu thô
app.use('/api', contentRouter); // người học: chỉ đọc nội dung đã xuất bản

// Mọi lỗi trong route đều về đây, để client luôn nhận JSON chứ không phải trang HTML kèm stack.
// Có hai nguồn lỗi "do người gọi": BadRequest do code của ta ném, và lỗi Express tự phát hiện
// khi đọc thân request (gắn sẵn err.status), vd JSON sai cú pháp (400) hay dữ liệu quá lớn (413).
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof BadRequest) {
    res.status(400).json({ error: err.message });
    return;
  }
  if (typeof err?.status === 'number' && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: err.status === 413 ? 'Dữ liệu gửi lên quá lớn' : 'Request không hợp lệ' });
    return;
  }
  console.error('[api]', err);
  res.status(500).json({ error: 'Lỗi máy chủ' });
};
app.use(errorHandler);

app.listen(PORT, HOST, () => {
  console.log(`[api] http://localhost:${PORT}`);
});
