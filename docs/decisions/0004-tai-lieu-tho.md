# ADR 0004 — Nhận tài liệu thô (API quản trị)

## Bối cảnh

Nhánh `feat/backend-content-pipeline` viết backend Express cho giao diện cũ. `main` đã viết lại
bằng Bun, nên chỉ chuyển sang phần `main` chưa có: nhận tài liệu thô (dán chữ, upload file)
để sau này AI trích xuất thành câu hỏi.

## Quyết định

- `server/admin.ts` (route, kiểm tra đầu vào) và `server/raw-documents.ts` (lưu trữ).
- Nội dung nằm trong bảng `raw_documents` của `db/zenlish.db`: sao lưu một file là đủ,
  trùng nội dung bị chặn bằng SHA-256.
- Xác thực bằng `ADMIN_TOKEN` thay vì phiên đăng nhập, vì bảng `users` chưa phân quyền.
- Giới hạn 10 MB một tài liệu.

## Không chuyển sang

- Server Express, API nội dung và bước seed từ `toeicCourseData.ts`: đã được thay thế.
- Cột `questions.raw_document_id` (truy vết câu hỏi về tài liệu gốc): thêm khi làm bước trích xuất.

## Việc còn lại

- Bước AI trích xuất, dùng `claimNextRawDocument` / `finishRawDocument`.
- Trả tài liệu kẹt ở `processing` về `new` khi worker chết giữa chừng.
