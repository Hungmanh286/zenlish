# 0001 — Lưu nội dung TOEIC vào một DB SQLite

- Ngày: 2026-12-24
- Trạng thái: đã duyệt, đang làm (GĐ1 xong)

## Bối cảnh

- Tài liệu khoá "Submarine TOEIC 2026" nằm trên Google Drive (folder `4. Submarine TOEIC 2026`):
  874 file, khoảng 2,5 GB (PDF 336 MB, mp3 678 MB, mp4 1,4 GB, 7 file `.ppt`, 1 Google Sheet từ vựng).
  Danh sách từng file: [`docs/drive-inventory.md`](../drive-inventory.md).
- Trước đây web nạp nội dung bằng `import` file TS/JSON tĩnh (`src/data/*.ts`, `src/data/lcBook.json`).
  Tiến độ học chỉ lưu trong `localStorage`. Không có backend.
- Cần một chỗ chứa chung cho LC, RC, BTVN, từ vựng và media, để làm web học TOEIC.

## Quyết định

1. **SQLite**, một file `db/zenlish.db`.
   - Không thêm thư viện: Python có sẵn `sqlite3` (cho script nhập liệu), Bun có sẵn `bun:sqlite` (cho API ở GĐ4).
   - Schema viết SQL chuẩn để sau này chuyển sang PostgreSQL ít phải sửa.
2. **Schema**: [`db/schema.sql`](../../db/schema.sql), 15 bảng chia 6 nhóm:
   khung khoá học, media, ngân hàng câu hỏi, từ vựng, lý thuyết, người học.
3. **Câu hỏi tách khỏi bộ đề**, nối qua `set_questions`.
   Cùng một đề gốc (vd Test 06) được dùng ở nhiều lesson, và bài "làm trên lớp" của Lesson 1 là bản sao BTVN 2.
   Lưu mỗi câu 1 lần, bộ đề chỉ trỏ tới; `display_label` cho phép mỗi bộ tự đánh số.
   `display_label` là TEXT (không phải số) vì Part 7 đoạn đôi/ba có nhãn kiểu `1.1`.
4. **`question_groups`** giữ phần đề chung của nhiều câu (hội thoại Part 3/4, đoạn văn Part 6/7).
   Transcript và đoạn văn lưu JSON trong 1 cột vì luôn được đọc cả khối;
   cấu trúc transcript giống kiểu `Turn[]` trong `src/data/lcTypes.ts`.
5. **Id dạng chữ, ổn định**. Câu LC giữ nguyên id của `lcBook.json` (`L3-EX-62`),
   để tiến độ đang lưu trong `localStorage` (`zenlish_lc_answers`) vẫn dùng được.
   Nhóm hội thoại đặt id theo câu đầu nhóm (`L3-EX-G32`).
6. **Nhập liệu bằng script Python** trong `tools/db/`, chạy lại được nhiều lần:
   - dùng "upsert" (có rồi thì cập nhật), không xoá DB, nên dữ liệu người học sau này không mất;
   - **mỗi importer chỉ ghi các cột nó có dữ liệu**. Vd `import_lc_book` không đụng tới lời giải,
     bản dịch, audio, và chỉ ghi đáp án khi giáo trình có; nhờ vậy chạy lại không xoá dữ liệu của importer khác;
   - danh sách câu của một bộ đề thì xoá rồi ghi lại (nó thuộc hẳn về bộ đề);
   - mọi thao tác ghi nằm trong 1 transaction, kể cả bước kiểm tra khoá ngoại ở cuối;
   - cuối mỗi lần chạy in cảnh báo (file thiếu, đáp án lệch, câu/nhóm mồ côi). Dòng mồ côi không tự xoá;
   - `--fresh` xoá cả file DB, nên script từ chối chạy khi bảng `users` đã có dữ liệu.
7. **Media** lưu trong `media_files`: `id` là đường dẫn web, `local_path` là file trên đĩa,
   giữ `drive_file_id` để đối chiếu với Drive, và `status` (`ok` / `broken` / `missing`).
   File tải từ Drive để trong `data-src/` (không đưa lên git). Không để vào `public/`,
   vì Vite chép toàn bộ `public/` vào bản build.
8. **Người học**: bảng `users`, `attempts`, `attempt_answers`, `vocab_reviews` đã có trong schema
   nhưng chưa dùng; đăng nhập và lưu tiến độ lên server làm ở GĐ4.

## Khác với bản kế hoạch ban đầu

- Bỏ `courses.code`: `courses.id` đã là mã (`sub-2026`).
- `question_sets.kind` dùng các giá trị có thật trong dữ liệu:
  `warmup`, `practice`, `actual_test`, `homework`, `demo_test`.
  "Làm ở nhà" / "làm trên lớp" là nơi làm bài, không phải loại bộ đề; xem lại ở GĐ3 nếu cần.
- Không lưu `hasAnswers` / `hasPhotos` của lcBook: tính được từ câu hỏi
  (`correct IS NULL`, `image_id IS NOT NULL`), lưu thêm thì dễ lệch nhau.

- `vocab_entries` nhận diện một từ bằng `(list_id, term)` thay vì vị trí, để chèn thêm từ vào sheet
  không làm tiến độ ôn (`vocab_reviews`) trỏ nhầm sang từ khác.

## Nguồn từ vựng (GĐ1b)

- File `data-src/4. Submarine TOEIC 2026/2026_Su_Danh sách từ vựng.xlsx`, đọc bằng `tools/db/xlsx.py`
  (thư viện chuẩn của Python, không cần openpyxl).
- Chỉ nhập 2 tab đang hiện cho học viên: "Danh sách BTVN " (33 danh sách, `RC-BTVN<N>`)
  và "Danh sách trên lớp" (13 danh sách có từ, `RC-L<N>`). Tổng 1.786 từ.
- Bỏ tab ẩn "Danh sách (Official)" dù tên là Official: với BTVN 5–33 nó khác hẳn tab hiện, và đối chiếu
  với PDF đáp án BTVN Reading thì tab hiện khớp 85–100% số từ, tab Official chỉ 0–20%.
  Ngoại lệ: BTVN 17 thì tab Official khớp 40/40, tab hiện 28/36. Cần người phụ trách xác nhận.
- Bỏ các tab ẩn "Lesson N" / "BTVN N" (bản nháp lúc soạn) và "Phân công lấy từ vựng".
- Từ trùng trong cùng danh sách bị bỏ lần sau và in cảnh báo
  (3 dòng nhập trùng y hệt; `transfer (v)` / `transfer (v,n)` ở BTVN 2).
- Danh sách chỉ trỏ tới bộ đề/lesson RC khi chúng đã có trong DB. Việc tra dựa trên kỹ năng và số
  (`skill = 'RC' AND number = N`), không dựa trên id, nên GĐ2 nhập RC xong thì build lại là tự nối.
- **Đánh đổi khi nhận diện từ bằng `(list_id, term)`**:
  - đổi thứ tự trong sheet thì id giữ nguyên (tiến độ ôn còn);
  - nhưng **sửa chính tả** một từ thì thành từ mới (id mới), từ cũ bị xoá cùng tiến độ ôn.
    Cảnh báo khi build ghi rõ số lượt ôn bị xoá;
  - hai mục cùng chữ khác loại từ (vd `present (n)` / `present (v)`) bị gộp làm một.
  Không có khoá nào tránh được cả 3 trường hợp; chọn cách này vì sheet hay được đổi thứ tự hơn là sửa chữ.
- Danh sách biến mất khỏi sheet thì không tự xoá, chỉ báo (như câu hỏi mồ côi).

## Nhập Reading (GĐ2)

Nguồn: các PDF "Giải chi tiết" (xuất từ Google Docs, chữ sạch). Code: `tools/db/rc_pdf.py` (tách PDF)
và `tools/db/import_rc.py` (ghi DB). Bộ đề: `RC-L{n}-EX` (luyện tập trên lớp) và `RC-BTVN{n}` (bài về nhà);
một bộ có thể gồm nhiều file (`PART 5. BTVN 26` + `PART 6. BTVN 26`). Id câu: `{bộ}-{số câu}`.

- **Cắt theo cột**: trang PDF là bảng 2 cột (trái: đề, lựa chọn, từ vựng, dịch; phải: lời giải).
  Đọc cả trang thì chữ 2 cột trộn vào nhau, nên cắt riêng từng cột bằng `pdftotext -x -y -W -H`.
- **Đáp án chốt theo đa số 3 nguồn**, xếp theo độ tin cậy: "=> Chọn X" trong lời giải, chữ VIẾT HOA
  trong câu tách cụm, bảng đáp án đầu file. Lý do: bảng đáp án in sai ở L11 câu 115 và BTVN 2 câu 14;
  lời giải BTVN 12 câu 125 bị chép nhầm từ câu khác. Mọi trường hợp lệch nhau hoặc chỉ có 1 nguồn đều có cảnh báo.
- **Kiểm tra ghép cột**: phân tích của lựa chọn X phải mở đầu bằng chữ của X (2.556/2.558 khớp;
  2 chỗ lệch là lỗi của chính PDF). Nếu lệch toàn bộ thì nghĩa là ghép nhầm câu.
- `explanation_md` = câu tách cụm + các bước giải + từ vựng bổ sung; giữ xuống dòng khi hiển thị.
  Phân tích từng lựa chọn vào `question_options.analysis_vi`.
- Lỗi trong tài liệu gốc (gửi trung tâm): BTVN 11 câu 104 ghi nhầm nhãn phân tích, câu 123 gõ "office"
  thay "observe"; BTVN 3 câu 16 thiếu phân tích A; BTVN 4 bảng đáp án đánh 101–130 nhưng đề đánh 1–30.

## Nhập Part 6/7 (GĐ2b, 2c)

- Bảng trong PDF kéo dài qua nhiều trang: `pdftotext -raw` in xen kẽ các ô ở chỗ sang trang. Những chỗ cần chính xác theo cột thì đọc theo TOẠ ĐỘ (`rc_pdf.layout_lines`): câu hỏi Part 7 in 2 cột, bảng BƯỚC 3 (đề | bản dịch | lời giải), bảng "bài đọc / bản dịch hoàn chỉnh" Part 6. Đoạn văn trong bản dịch tách theo khoảng trống dọc (`rc_pdf.paragraphs`).
- Đáp án Part 7 bỏ phiếu 3 nguồn: "Đáp án: (X)" của lời giải > lựa chọn duy nhất được phân tích "Đúng" > bảng đáp án. Câu hỏi NOT có 3 lựa chọn "Đúng" nên nguồn thứ 2 tự bỏ phiếu trắng.
- Mỗi đoạn văn qua "cửa kiểm tra" trước khi nhập (đủ 4 lựa chọn + đáp án, có bản dịch, đoạn văn không lẫn câu hỏi, lựa chọn không lẫn chữ câu khác...). Không đạt thì bỏ cả đoạn, có cảnh báo.
- Mã nhóm Part 7 lấy từ câu dẫn (`Questions 147-148` -> `G147`, `Đoạn 1` -> `G1.1`) để ổn định khi parser thay đổi. Lần nhập lại xoá câu/nhóm cũ không còn sinh ra (`prune_set`), trừ câu đã có học viên làm bài.
- Đoạn đôi/ba lưu 1 thân bài: không tách được ranh giới văn bản một cách tin cậy từ chữ (xem PROGRESS).

## Video, slide, lý thuyết (GĐ5)

- **Video chữa bài** (`tools/db/import_videos.py`) -> `questions.video_id`. Id gắn với file, không với câu:
  `/video/<Drive id>.mp4`, để đổi cách ghép không sinh dòng trùng `drive_file_id` (UNIQUE).
  Bộ đề đoán từ folder cha của "Video chữa chi tiết" (RC Lesson 1 -> `RC-L1-EX`, LC Lesson 1 làm ở nhà -> `L1`,
  BTVN 1/4 -> `BTVN1`/`BTVN4`). Số cuối tên file = `display_label`; có folder `Part N` thì ghép theo (Part, số)
  vì `L1` có Part 1 câu 1-6 lẫn Part 2 câu 1-25. Đã xem khung hình video để chắc số khớp câu
  (file Part 1 của L1 tên `Su_L2_...` là đặt tên nhầm). 113 video, đủ 100% câu của 4 bộ.
- **Slide** (`tools/db/import_slides.py`) -> `lesson_media`: 7 file `.ppt` đổi sang PDF bằng LibreOffice vào
  `data-build/slides/` (dùng lại nếu PDF mới hơn `.ppt`; lỗi thì cảnh báo, bỏ qua). Slide Lesson k -> `RC-Lk`;
  `Part 6/7 - 2026` -> mọi lesson RC có Part 6/7 trong `parts_json`. Profile LibreOffice riêng ở `data-build/.lo-profile`;
  quá giờ thì giết cả nhóm tiến trình (không sót `soffice.bin`).
- Video/slide không còn trên Drive: mỗi lần build, dòng `/video/...`, `/slides/...` cũ chuyển `missing` (server
  không phục vụ), file còn thấy được ghi lại `ok`. Thiếu công cụ (ffprobe, soffice, pdftotext) hay file hỏng
  thì cảnh báo và bỏ qua phần đó, không làm hỏng build, không xoá dữ liệu đã có.
- **Lý thuyết** (`tools/db/import_theory.py`) -> `lesson_sections`, xoá rồi ghi lại theo lesson (chỉ khi lần này
  tách được nội dung; tách thất bại thì giữ mục cũ):
  - RC Lesson 1-10: phần "I. LÝ THUYẾT" của PDF giải chi tiết, tách bằng `rc_theory.py` theo toạ độ
    (tiêu đề = chữ to; nối dòng bị ngắt; bảng dựng lại theo khe trống giữa các cột, 1 hàng = từ dải có
    chữ ở cột đầu tới trước dải có chữ ở cột đầu kế tiếp; in thành `**nhãn hàng**` + `- tên cột: ô`, ô nhiều
    ý thì `tên cột:` + mỗi ý 1 dòng `- `, vì trình hiển thị Markdown của web không vẽ bảng).
    Cửa kiểm tra cho từng mục: đủ mọi dòng của PDF và đúng thứ tự đọc (chữ ở dải trên nhãn hàng phải
    đứng trước nhãn đó); mục trượt thì bỏ riêng mục đó, có cảnh báo.
  - LC: đọc `src/data/lcGuide.ts` như văn bản (`lc_guide.py`, không chạy TS). Mỗi lesson nhận phần giới thiệu
    các Part của nó, khối phương pháp có "Part N" trùng Part của lesson, và khối phương pháp chung.

## Để ý ở các GĐ sau

- Câu lấy từ đề gốc dùng ở nhiều bộ (vd Test 06 ở Lesson 3, Lesson 6 và BTVN) nên đặt id theo đề gốc
  (`T06-41`, nhóm `T06-G41`), không theo bộ đề như các câu của lcBook.
- Nếu có câu thiếu file audio cắt lẻ (vd `Test_06-92-94.mp3`), cần thêm mốc thời gian
  (`start_sec`, `end_sec`) để phát đoạn tương ứng trong file audio cả đề.

## Phương án đã cân nhắc

- **PostgreSQL qua Supabase**: có sẵn đăng nhập và lưu file. Bỏ vì phải thêm thư viện và tài khoản dịch vụ,
  và tài liệu khoá học sẽ nằm trên dịch vụ ngoài. Có thể chuyển sang sau.
- **Giữ JSON tĩnh**: đơn giản nhất nhưng không lưu được tiến độ người học, và khó truy vấn chéo
  (vd "các câu sai nhiều nhất của Part 3").

## Hệ quả

- `db/zenlish.db` không đưa lên git; build lại bằng `python3 tools/db/build.py`.
  Khi đưa web lên mạng cần server có ổ đĩa và có sẵn dữ liệu nguồn.
- SQLite chỉ cho 1 tiến trình ghi tại một thời điểm: đủ cho vài trăm học viên, chưa hợp cho quy mô lớn.

## Lộ trình

| GĐ | Việc | Trạng thái |
|---|---|---|
| 1 | Schema + nhập `lcBook.json` (1.008 câu LC) | xong |
| 1b | Nhập từ vựng từ Google Sheet (1.786 từ, 46 danh sách) | xong |
| 2a | RC Part 5 từ PDF giải chi tiết (640 câu, 23 file) | xong |
| 2b | RC Part 6 (7 file, 3 kiểu trình bày khác nhau) | xong (BTVN 13 bỏ 4/8 đoạn) |
| 2c | RC Part 7 (19 file) | xong (489 câu) |
| 3 | Gắn audio thật cho LC; đáp án 6 bộ Actual Test (220 câu đang thiếu) | |
| 4 | API + frontend đọc từ API; đăng nhập, lưu tiến độ | |
| 5 | Video, slide, lý thuyết | xong (113 video, 7 slide, 68 mục lý thuyết) |
