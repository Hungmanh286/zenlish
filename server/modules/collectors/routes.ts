import express, { Router } from 'express';
import { BadRequest } from '../../shared/errors.ts';
import {
  getRawContent,
  getRawDocument,
  listRawDocuments,
  saveRawDocument,
  type RawDocumentInput,
  type RawStatus,
} from '../raw-store/repository.ts';
import { collectPastedText, collectUploadedFile, MAX_DOCUMENT_BYTES } from './collectors.ts';

// API quản trị để nạp và xem tài liệu thô. Gắn dưới /api/admin, sau lớp kiểm tra
// X-Admin-Token (xem server/index.ts và server/shared/admin-auth.ts).
export const collectorsRouter = Router();

const RAW_STATUSES: RawStatus[] = ['new', 'processing', 'processed', 'failed'];

/** Lưu và trả lời: 201 nếu là tài liệu mới, 200 nếu nội dung này đã có sẵn. */
function saveAndRespond(res: express.Response, input: RawDocumentInput): void {
  const { document, duplicate } = saveRawDocument(input);
  res.status(duplicate ? 200 : 201).json({ document, duplicate });
}

function parseId(text: string): number {
  if (!/^\d+$/.test(text)) throw new BadRequest('id phải là số nguyên');
  return Number(text);
}

// Dán văn bản. Body JSON: { "text": "...", "label": "Đề luyện số 3" }
// express.json đọc thân request và đổi JSON thành object ở req.body. Giới hạn nhỉnh hơn
// MAX_DOCUMENT_BYTES vì JSON thêm ký tự thoát vào văn bản (vd xuống dòng thành \n).
collectorsRouter.post('/raw-documents/text', express.json({ limit: MAX_DOCUMENT_BYTES * 1.2 }), (req, res) => {
  saveAndRespond(res, collectPastedText({ text: req.body?.text, label: req.body?.label }));
});

// Upload file. Thân request chính là nội dung file, loại file nằm ở header Content-Type:
//   curl --data-binary @de1.pdf -H "Content-Type: application/pdf" -H "X-Admin-Token: ..." \
//        "http://localhost:3001/api/admin/raw-documents/file?filename=de1.pdf&label=De%201"
// express.raw đọc toàn bộ thân request thành một Buffer (req.body), không phân tích gì thêm.
collectorsRouter.post(
  '/raw-documents/file',
  express.raw({ type: () => true, limit: MAX_DOCUMENT_BYTES }),
  (req, res) => {
    saveAndRespond(
      res,
      collectUploadedFile({
        bytes: req.body,
        contentType: req.headers['content-type'],
        filename: req.query.filename,
        label: req.query.label,
      }),
    );
  },
);

// Danh sách tài liệu (không kèm nội dung). Lọc: ?status=new
collectorsRouter.get('/raw-documents', (req, res) => {
  const { status } = req.query;
  if (status !== undefined && !RAW_STATUSES.includes(status as RawStatus)) {
    throw new BadRequest(`status phải là một trong: ${RAW_STATUSES.join(', ')}`);
  }
  res.json(listRawDocuments(status as RawStatus | undefined));
});

collectorsRouter.get('/raw-documents/:id', (req, res) => {
  const document = getRawDocument(parseId(req.params.id));
  if (!document) {
    res.status(404).json({ error: 'Không tìm thấy tài liệu' });
    return;
  }
  res.json(document);
});

// Tải lại đúng nội dung gốc đã nạp.
collectorsRouter.get('/raw-documents/:id/content', (req, res) => {
  const id = parseId(req.params.id);
  const document = getRawDocument(id);
  const content = getRawContent(id);
  if (!document || !content) {
    res.status(404).json({ error: 'Không tìm thấy tài liệu' });
    return;
  }
  // nosniff + attachment: trình duyệt không tự chạy nội dung người khác upload lên.
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="raw-document-${id}"`);
  res.type(document.mimeType === 'text/plain' ? 'text/plain; charset=utf-8' : document.mimeType).send(content);
});
