# Chỉ mục nội dung và evidence học thuật Giga

## Mẫu bìa mới do người dùng cung cấp

Người dùng yêu cầu bìa/các trang đầu theo file DOCX nhóm Trung ngày 07/12/2026. Reference được giữ nguyên, SHA-256 `20c8c70f98652a9a6022c1b046cc64b256c8a6e6ea12c7dd615964264092751e`. Đã render reference 35 trang thành PDF và xem trang 1–4 cho phạm vi bìa/mục lục/lời mở đầu; không tái sử dụng nội dung báo cáo khách sạn. Chỉ các paragraph bìa và logo gốc được chuyển sang layout Giga; tên đề tài, giảng viên, thành viên, lớp, nhóm, địa điểm được thay bằng nội dung Giga hoặc placeholder.

Giữ tên trường/khoa và logo theo mẫu hình thức; thông tin học vụ cần xác nhận trước bản nộp cuối. Bìa giữ font/cỡ/màu và nhịp bố cục của mẫu, không đánh số trang; nội dung giữ TNR 13 pt và lề 2,5/2,5/3/2 cm theo directive trước. Layout hiện có 4 trang, đã xem cả 4; đã căn giữa logo và căn hàng metadata. Kiểm tra cấu trúc xác nhận reference không đổi, hash logo khớp, tên sinh viên nhóm mẫu không xuất hiện, 2 sections và đúng 7 heading chính. Bản này vẫn chưa phải báo cáo kết quả release cuối.

**Trạng thái: ĐANG CHUẨN BỊ, CHƯA ĐỦ ĐIỀU KIỆN NỘP BẢN CUỐI.** Task 17T-96. `content_manifest.json` là nguồn chung cho Word, slide, hướng dẫn và kịch bản; các trường release còn trống có chủ đích.

## Nguồn và phạm vi chứng minh

| ID | Nguồn | Đã xác minh | Không được suy ra |
|---|---|---|---|
| E01 | Google Drive: mẫu trường được chủ đề tài cung cấp | Tải file .doc 62.976 byte, trích xuất văn bản bằng Word; TNR 13, A4, multiple 1.3, cách đoạn 6 pt, lề 2,5/2,5/3/2 cm | Quy định 35–60 trang không thay yêu cầu mini-project ~20 trang |
| E02 | Main 7c636de và tài liệu kỹ thuật | Cấu trúc React/Vite, Hono/TypeScript, PostgreSQL; cần đọc đúng revision khi chốt | Không mô tả mọi branch là production |
| E03 | PR #78, 5898671 | Auth dùng API session; local web 529/529, typecheck/build và scanner hiện có pass | Chưa hoàn tất Real-only; chưa deploy; không phải live acceptance |
| E04 | DigitalOcean connector ngày 07/12/2026 | Có Droplet active ở sgp1; App Platform rỗng | Chưa xác minh cấu hình container, DB, backup hoặc deployed SHA |
| E05 | curl trên hostname trong manifest ngày 07/12/2026 | /login và /health HTTP 200, TLS verify 0 | Không chứng minh đăng nhập, AI streaming, persistence hay bản V1 mới |
| E06 | docs/release/GIGA_CLOUD_REPORT_MATERIALS.md | Tư liệu lịch sử ngày 30/11 | Trạng thái “chưa có Droplet” đã cũ; không dùng làm current topology |

## Quy tắc ảnh

Chỉ đưa ảnh chụp thật vào `evidence/cloud`, `deployment`, `application`, `mobile`, `testing`. Mỗi ảnh cần filename, thời gian, environment, SHA nếu biết, route/source, caption và trạng thái redaction. Chưa có screenshot final release trong thư mục này. Sơ đồ thiết kế trong `Giga_Architecture_Diagrams` phải ghi rõ source/revision và không được coi là screenshot triển khai.

Không đóng gói .env, token, private keys, cookie, connection strings, dump người dùng hoặc log riêng tư. ZIP cuối chỉ lấy file trong allowlist manifest sau khi kiểm tra nội dung và render.

## Điều kiện chốt hồ sơ

Milestone chuẩn bị ngày 07/12/2026: đã tạo native DOCX bằng `python-docx`, mở bằng Word để cập nhật fields/TOC và export PDF; render bằng Poppler, xem cả 4/4 trang và sửa font/màu heading kế thừa từ theme. Kiểm tra cấu trúc xác nhận A4, lề 2,5/2,5/3/2 cm, body TNR 13 pt, multiple 1,3 và đúng bảy Heading 1. File `_work/Giga_BaoCao_Layout.docx` và PDF tương ứng là layout 4 trang phục vụ chuẩn bị; không phải báo cáo ~20 trang cuối. Không tạo PPTX, hướng dẫn, ZIP hoặc kết quả triển khai giả để điền tên file còn thiếu.

Chỉ tạo tên file final sau khi xác minh release version, SHA triển khai, scope thực tế và acceptance. Bản layout trong `_work` phục vụ kiểm tra định dạng, không phải báo cáo kết quả. Tổng số trang, slide, speaker notes và render QA phải được đo trên file xuất cuối; không dự đoán là đã đạt.
