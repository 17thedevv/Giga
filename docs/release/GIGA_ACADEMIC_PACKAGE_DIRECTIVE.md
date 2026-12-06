# GIGA V1.0 — FINAL ACADEMIC REPORT, PRESENTATION AND DEMONSTRATION PACKAGE

## 1. ROLE AND OBJECTIVE

Bạn là Codex, chịu trách nhiệm hoàn thiện bộ hồ sơ báo cáo học phần Điện toán đám mây cho dự án Giga sau khi quá trình phát triển, kiểm thử, nghiệm thu và triển khai Giga v1.0 hoàn thành.

Repository:

https://github.com/17thedevv/Giga

Linear project:

Giga — Cloud Mini-Project.

Tên đề tài đề xuất:

**XÂY DỰNG VÀ TRIỂN KHAI NỀN TẢNG TRỢ LÝ TRÍ TUỆ NHÂN TẠO GIGA TRÊN HẠ TẦNG ĐIỆN TOÁN ĐÁM MÂY**

English title:

Design and Deployment of Giga AI Assistant Platform on Cloud Infrastructure.

Mục tiêu không phải chỉ tạo nội dung Markdown hoặc dàn ý.

Phải tạo các file Word, PDF, PowerPoint và bộ tài liệu có thể sử dụng trực tiếp để nộp bài, thuyết trình và bảo vệ mini-project.

## 2. EXECUTION TIMING

Đây là phase cuối cùng của GIGA MASTER EXECUTION.

Chỉ hoàn thiện báo cáo kết quả triển khai sau khi xác minh:

- Final release commit.
- Actual deployment environment.
- Public HTTPS URL.
- Deployed application revision.
- Frontend và backend hoạt động.
- PostgreSQL connectivity.
- Release acceptance.
- Actual supported features.
- Cloud deployment evidence.

Có thể chuẩn bị bố cục, sơ đồ và phần lý thuyết trước.

Không tự bịa deployment success, kết quả kiểm thử, screenshot hoặc tính năng chưa triển khai.

Nếu deployment còn blocker, ghi rõ trạng thái và chỉ hoàn thiện phần đã có bằng chứng.

## 3. SOURCE OF TRUTH

Thu thập thông tin từ:

- README.md.
- AGENTS.md.
- Source code thực tế.
- Architecture documentation.
- API contracts.
- Database schema.
- Migrations.
- Docker Compose configurations.
- Nginx configurations.
- Cloud runbooks.
- GitHub releases.
- GitHub pull requests.
- GitHub Actions.
- Linear issues.
- Execution ledger.
- Closure report.
- UI audit evidence.
- Deployment logs.
- Actual application screenshots.
- Cloud provider dashboard.
- Actual cloud usage and billing records nếu được phép truy cập.

Đặc biệt đọc:

- `docs/engineering/GIGA_MASTER_PROMPT.md`
- `docs/engineering/GIGA_MASTER_EXECUTION.md`
- `docs/evidence/GIGA_MASTER_CLOSURE_REPORT.md`
- `docs/evidence/GIGA_V1_UI_AUDIT.md` nếu đã được tạo.

Sử dụng final deployed revision làm nguồn chính cho báo cáo kết quả.

Không lấy thông tin từ branch chưa merge để mô tả production.

Không đánh đồng:

- Implementation completed với deployed.
- Unit tests với live acceptance.
- Mock fixtures với actual AI execution.
- GitHub PR merged với production rollout.
- Cloud control plane với live isolated execution.

## 4. UNIVERSITY REQUIREMENTS

Báo cáo mini-project phải dài khoảng 20 trang A4 và có đúng bảy phần chính:

1. Mô tả bài toán.
2. Dịch vụ Cloud được lựa chọn.
3. Phân công công việc.
4. Kế hoạch thực hiện.
5. Các bước triển khai lên Cloud.
6. Kết quả sau triển khai.
7. Kết luận và hướng phát triển.

Mẫu trình bày của trường:

https://docs.google.com/document/d/1EEr5p1hp46VBLuG1wmw51AvIj29QLIkd/edit?tab=t.0

Mẫu chung dành cho báo cáo thực tập quy định 35–60 trang, nhưng mini-project này có yêu cầu riêng khoảng 20 trang.

Ưu tiên yêu cầu khoảng 20 trang của mini-project. Sử dụng quy định của mẫu chung cho định dạng, bố cục và cách trình bày.

## 5. REPORT FORMATTING

Tạo báo cáo Word với các thiết lập bắt buộc:

- Khổ giấy A4: 210 × 297 mm.
- Font Times New Roman.
- Cỡ chữ nội dung 13 pt.
- Line spacing: Multiple 1.3 lines.
- Before paragraph: 6 pt.
- After paragraph: 6 pt.
- Lề trên: 2,5 cm.
- Lề dưới: 2,5 cm.
- Lề trái: 3 cm.
- Lề phải: 2 cm.
- Số trang ở giữa phía dưới.
- Nội dung căn đều hai lề.
- Tên chương viết hoa và in đậm.
- Heading styles nhất quán.
- Mục lục tự động.
- Danh mục bảng biểu.
- Danh mục hình ảnh.
- Danh mục từ viết tắt nếu cần thiết.

Đánh số tiểu mục theo cấu trúc:

- 1.1.
- 1.2.
- 1.2.1.
- 1.2.2.

Không tạo nhóm tiểu mục chỉ có một mục con.

Đánh số hình ảnh và bảng biểu theo chương.

Ví dụ:

- Hình 5.1. Giao diện quản lý Droplet.
- Hình 5.2. Cấu hình triển khai Docker Compose.
- Bảng 3.1. Phân công công việc.
- Bảng 6.1. Kết quả kiểm thử hệ thống.

Tên bảng đặt phía trên bảng.

Tên hình đặt phía dưới hình.

Sử dụng caption, sequence fields và cross-reference tự động khi công cụ hỗ trợ.

Tất cả hình ảnh phải rõ nét, đúng nội dung và có nguồn nếu sử dụng từ bên ngoài.

Không kéo giãn chữ hoặc hình ảnh sai tỷ lệ để đủ số trang.

Không tạo quá nhiều trang trống.

Không viết lan man để kéo dài báo cáo.

Mục tiêu là khoảng 20 trang, có thể dao động nhẹ theo bố cục thực tế.

## 6. REPORT COVER AND FRONT MATTER

Tạo trang bìa theo mẫu của trường nếu các thông tin đó đã được xác nhận:

- Đại học.
- Trường.
- Khoa.
- Học phần: Điện toán đám mây.
- Tên đề tài.
- Giảng viên hướng dẫn.
- Nhóm sinh viên.
- Họ tên thành viên.
- Mã sinh viên.
- Lớp.
- Địa điểm.
- Năm thực hiện.

Tìm thông tin chính xác từ các báo cáo hoặc tài liệu dự án đã có.

Nếu chưa biết thông tin, để placeholder dễ nhận biết.

Không tự bịa tên giảng viên, mã sinh viên, lớp hoặc thông tin cá nhân.

Các phần đầu báo cáo gồm:

- Trang bìa.
- Mục lục.
- Lời mở đầu.
- Danh mục hình ảnh/bảng biểu nếu phù hợp.

Lời mở đầu trình bày:

- Lý do chọn đề tài.
- Mục đích.
- Đối tượng nghiên cứu.
- Phạm vi nghiên cứu.
- Ý nghĩa thực tiễn.
- Mối liên hệ với học phần Điện toán đám mây.

## 7. REPORT CONTENT — SEVEN MAIN SECTIONS

### PHẦN 1. MÔ TẢ BÀI TOÁN

Trình bày rõ vấn đề nghiên cứu và giải pháp Giga.

#### Bối cảnh

- Nhu cầu sử dụng trợ lý AI qua Internet.
- Nhu cầu quản lý hội thoại và dữ liệu người dùng.
- Nhu cầu tích hợp AI provider.
- Nhu cầu triển khai ứng dụng có thể truy cập từ nhiều thiết bị.
- Nhu cầu bảo mật và kiểm soát chi phí.

#### Bài toán

Giga là nền tảng web ứng dụng AI được thiết kế và triển khai trên Cloud, cung cấp khả năng tương tác với mô hình ngôn ngữ, quản lý hội thoại, cấu hình provider, cá nhân hóa và các chức năng Agent trong phạm vi thực tế đã triển khai.

#### Input

Mô tả dữ liệu đầu vào thực tế:

- Tài khoản người dùng.
- Prompt.
- Nội dung hội thoại.
- Lựa chọn model.
- Reasoning effort.
- User preferences.
- Skills.
- Provider configuration.
- Agent workspace information nếu thuộc phạm vi phát hành.

#### Processing

Mô tả luồng xử lý:

1. Người dùng truy cập ứng dụng.
2. Frontend gửi authenticated request.
3. Backend xác thực và kiểm tra quyền.
4. Backend kiểm tra quota và provider configuration.
5. Backend gọi AI provider theo chính sách đã duyệt.
6. Kết quả được stream về frontend.
7. Dữ liệu được lưu trong PostgreSQL.
8. Người dùng có thể truy cập lại lịch sử.

Xác minh luồng xử lý từ source code thực tế.

#### Output

- AI-generated responses.
- Persisted conversations.
- Generation status.
- Usage and quota information.
- Settings.
- Các kết quả Agent đã được kiểm chứng.

#### Phân tích thiết kế

Bao gồm:

- Functional requirements.
- Non-functional requirements.
- Use cases.
- Actors.
- System boundaries.
- Kiến trúc tổng thể.
- Luồng dữ liệu.
- Database ERD ở mức phù hợp.

Giải thích vì sao Giga không phải website tĩnh hoặc template đơn giản.

### PHẦN 2. DỊCH VỤ CLOUD ĐƯỢC LỰA CHỌN

Đây là phần trọng tâm của học phần.

Xác minh actual production topology.

Nếu DigitalOcean là môi trường triển khai chính, trình bày DigitalOcean là dịch vụ chính.

Nếu Render hoặc dịch vụ khác chỉ được dùng trong giai đoạn thử nghiệm, mô tả là phương án thử nghiệm hoặc tiền triển khai.

Không trình bày tất cả cloud providers như đều đang phục vụ production.

Nội dung:

#### Tổng quan dịch vụ

- Nhà cung cấp.
- Loại hình dịch vụ Cloud.
- Infrastructure as a Service hoặc Platform as a Service theo đúng dịch vụ thực tế.
- Virtual machines.
- Managed services nếu thực sự sử dụng.
- Networking.
- Storage.
- Security.
- Monitoring.

#### Giao diện quản trị

Chụp ảnh giao diện sau khi đăng nhập:

- Cloud dashboard.
- Compute instance.
- Region.
- CPU/RAM/Disk configuration.
- Networking.
- Firewall.
- Resource monitoring.
- Billing/usage nếu được phép.

Chỉ sử dụng screenshot thật.

Che dữ liệu nhạy cảm.

#### Lý do lựa chọn

Phân tích:

- Phù hợp với web application.
- Khả năng chạy Docker.
- Khả năng triển khai frontend/backend/database.
- Chi phí.
- Khả năng quản trị.
- HTTPS.
- Khả năng mở rộng.
- Backup.
- Tính phù hợp với phạm vi mini-project.

#### Công nghệ hỗ trợ

Giải thích vai trò của các thành phần thực tế:

- Docker.
- Docker Compose.
- Nginx.
- PostgreSQL.
- React.
- Vite.
- TypeScript.
- Backend framework.
- Gemini API.
- GitHub Actions.
- Linux.
- HTTPS/TLS.

Không liệt kê công nghệ không xuất hiện trong final release.

#### Kiểm soát chi phí

Trình bày:

- Chi phí thuê cloud instance.
- Provider quota.
- AI usage limits.
- Budget controls.
- Monitoring.
- Biện pháp tránh phát sinh chi phí ngoài dự kiến.

Sử dụng actual billing hoặc current verified pricing khi cần.

Phân biệt chi phí thực tế và chi phí dự kiến.

Không bịa số tiền.

### PHẦN 3. PHÂN CÔNG CÔNG VIỆC

Trình bày đúng lịch sử nhóm.

Tận dụng GitHub, Linear, project evidence để xác định công việc của các thành viên.

Phân công lịch sử có thể bao gồm:

- Trà: backend, architecture, database, cloud infrastructure, security.
- Thư: frontend, UI/UX, integration, browser testing.

Phải xác minh lại theo dữ liệu thực tế.

Mô tả giai đoạn cuối sử dụng coding agent để hỗ trợ tích hợp và hoàn thiện nếu cần thiết, không gán công lao không có bằng chứng cho bất kỳ thành viên nào.

Không viết rằng toàn bộ công việc do một người hoặc hai người thực hiện nếu lịch sử không chứng minh điều đó.

Tạo bảng:

- Thành viên.
- Vai trò.
- Công việc.
- Sản phẩm bàn giao.
- Kết quả.

Giữ nội dung rõ ràng, phù hợp yêu cầu phân công nhóm của giảng viên.

### PHẦN 4. KẾ HOẠCH THỰC HIỆN

Trình bày các giai đoạn:

1. Phân tích yêu cầu.
2. Thiết kế hệ thống.
3. Thiết kế API và database.
4. Xây dựng backend.
5. Xây dựng frontend.
6. Tích hợp AI provider.
7. Kiểm thử.
8. Chuẩn bị Cloud.
9. Deployment.
10. Nghiệm thu.
11. Báo cáo.

Tạo bảng kế hoạch gồm:

- Giai đoạn.
- Nội dung công việc.
- Thời gian dự kiến.
- Kết quả dự kiến.
- Kết quả thực tế.

Sử dụng Linear và Git history để xác minh timeline.

Phân biệt kế hoạch ban đầu và những thay đổi trong quá trình thực hiện.

Giải thích ngắn gọn quyết định Feature Freeze và Real-only architecture.

Không bịa timeline.

Có thể sử dụng Gantt chart đơn giản, dễ đọc.

### PHẦN 5. TRIỂN KHAI GIGA LÊN CLOUD

Đây phải là phần chi tiết nhất của báo cáo.

Trình bày các bước thực tế từ đầu đến khi public application hoạt động.

#### Bước 1. Chuẩn bị mã nguồn

- Repository.
- Release branch/tag.
- Source revision.
- Dependencies.
- Build requirements.

#### Bước 2. Chuẩn bị tài nguyên Cloud

- Đăng nhập Cloud dashboard.
- Lựa chọn instance.
- Region.
- Operating system.
- Compute resources.
- Storage.
- Networking.

Đính kèm ảnh thực tế.

#### Bước 3. Cấu hình truy cập và bảo mật

- SSH.
- Firewall.
- Network rules.
- Least privilege.
- Backend-only secrets.

Không chụp hoặc in private key, password hay token.

Không mở SSH và PostgreSQL công khai chỉ để minh họa.

#### Bước 4. Chuẩn bị môi trường triển khai

- Docker installation.
- Docker Compose.
- Repository checkout.
- Environment configuration.
- Secret configuration.

Trích xuất command thực tế từ runbook.

Không tự tạo command không tương thích với hệ thống.

#### Bước 5. Triển khai database

- PostgreSQL service.
- Database schema.
- Persistent volume.
- Database roles.
- Migration process.
- Backup.

Giải thích dữ liệu được giữ như thế nào khi container restart.

#### Bước 6. Build frontend/backend

- Frontend build.
- Backend build.
- Docker image.
- Dependency installation.
- Shared contracts.

#### Bước 7. Khởi chạy các services

- Application service.
- PostgreSQL.
- Nginx.
- Migration service nếu có.
- Các service phụ trợ thực tế.

Minh họa Docker Compose topology.

Chụp sanitized service status.

#### Bước 8. Public access và HTTPS

- Reverse proxy.
- Routing.
- Domain nếu có.
- HTTPS certificate.
- Same-origin API.
- Public endpoint.

Sử dụng URL đã được xác minh.

#### Bước 9. Kiểm tra sau triển khai

- API health.
- Readiness.
- Application access.
- Authentication.
- Database connectivity.
- Chat functionality.
- SSE streaming.
- Provider settings.

#### Bước 10. Monitoring và backup

- Container health.
- Resource usage.
- Logs.
- Database backup.
- Off-host backup nếu có.
- Restore evidence.
- Rollback strategy.

#### Bước 11. Release verification

- Final deployed revision.
- GitHub release.
- CI.
- Security acceptance.
- Browser acceptance.
- Actual known limitations.

Mỗi bước phải có:

- Mục đích.
- Thao tác.
- Command hoặc configuration phù hợp.
- Kết quả mong đợi.
- Kết quả thực tế.
- Hình ảnh minh họa.

Không chạy lại production deployment hoặc destructive operations chỉ để lấy screenshot.

Nếu cần minh họa deployment từ đầu, sử dụng existing evidence hoặc môi trường thử nghiệm được phép.

### PHẦN 6. KẾT QUẢ SAU KHI TRIỂN KHAI

Trình bày sản phẩm Giga v1.0 đã triển khai thực tế.

#### Tổng quan hệ thống

- Public application URL.
- Deployment date.
- Release version.
- Kiến trúc đang sử dụng.
- Các chức năng thực tế.

#### Hướng dẫn sử dụng và hình ảnh

Chụp screenshot mới từ final deployed application:

1. Trang đăng ký.
2. Trang đăng nhập.
3. Giao diện GigaChat.
4. Tạo hội thoại.
5. AI response.
6. Streaming.
7. Reasoning controls.
8. Conversation history.
9. Stop/Retry/Regenerate.
10. Settings.
11. Provider configuration.
12. Giga Key usage.
13. Gemini BYOK.
14. Skills.
15. Personalization.
16. GigaAgent workspace.
17. Agent run history.
18. File explorer và verification nếu được hỗ trợ.
19. Light theme.
20. Dark theme.
21. Mobile responsive.

Chỉ lựa chọn những ảnh có giá trị minh họa cao đưa vào báo cáo.

Các ảnh bổ sung lưu trong evidence folder.

#### Real-only architecture

Mô tả phiên bản phát hành sử dụng backend API thực tế.

Không còn Mock/Real mode switching trong production.

Mock fixtures chỉ phục vụ automated testing.

Các capability chưa hoàn thành được disabled hoặc loại khỏi phạm vi phát hành.

Không mô tả Demo-only Agent execution hoặc artifact như chức năng thực tế.

#### Kết quả kiểm thử

Tạo bảng:

- Hạng mục.
- Phương pháp.
- Kết quả.
- Số lượng tests nếu có.
- Evidence.

Bao gồm:

- Frontend.
- Backend.
- PostgreSQL integration.
- Browser.
- Authentication.
- Security.
- Responsive.
- Deployment.
- Backup/restore.

Sử dụng kết quả trên final release revision hoặc ghi rõ revision nếu evidence thuộc giai đoạn khác.

#### Đánh giá

Đánh giá dựa trên:

- Mức độ đáp ứng yêu cầu.
- Khả năng truy cập qua Internet.
- Tính ổn định.
- Tính bảo mật.
- Khả năng duy trì dữ liệu.
- Chi phí.
- Khả năng mở rộng.
- Hạn chế.

Không tạo benchmark giả.

Không tự bịa latency, uptime, concurrent-user capacity hoặc số lượng người dùng.

### PHẦN 7. KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

Tóm tắt:

- Bài toán đã giải quyết.
- Kết quả thực tế.
- Kiến thức Cloud đã vận dụng.
- Thành công của quá trình deployment.
- Giá trị của kiến trúc hệ thống.
- Những hạn chế còn lại.

Hướng phát triển có thể gồm:

- Personal Memory.
- RAG.
- Vector search.
- Plugins.
- External connectors.
- Isolated Cloud Agent execution.
- Workspace import.
- Artifact packaging.
- Horizontal scaling.
- Advanced observability.

Chỉ ghi các chức năng chưa được phát hành dưới dạng future development.

Không mô tả chúng là kết quả đã hoàn thành.

## 8. ARCHITECTURE DIAGRAMS

Tạo các sơ đồ rõ ràng, có thể sử dụng trong Word và PowerPoint.

Ưu tiên vector hoặc ảnh độ phân giải cao.

Tối thiểu:

1. System context diagram.
2. Cloud deployment architecture.
3. Application component architecture.
4. GigaChat request/response sequence.
5. Database ERD.
6. CI/CD pipeline.
7. Deployment workflow.

Sơ đồ Cloud phải phản ánh topology thực tế.

Ví dụ về hướng biểu diễn, cần điều chỉnh theo actual deployment:

User Browser
→ HTTPS
→ Nginx Reverse Proxy
→ Giga Application
→ PostgreSQL

Giga Application
→ AI Provider API

GitHub Repository
→ GitHub Actions
→ Verified Release Artifact
→ Approved Cloud Deployment

Không vẽ CI tự động deploy nếu deployment thực tế cần thao tác thủ công.

Không vẽ managed database nếu PostgreSQL thực tế chạy trong Docker Compose trên VM.

Phân biệt external AI API với Cloud hosting service.

## 9. POWERPOINT PRESENTATION

Tạo file PowerPoint hoàn chỉnh, khoảng 18–22 slides.

Thời lượng thiết kế đề xuất: 12–15 phút, chưa bao gồm hoặc điều chỉnh theo thời lượng demo thực tế.

Nếu giảng viên cung cấp giới hạn thời gian khác, ưu tiên yêu cầu đó.

### Slide structure

Slide 1 — Trang bìa

- Tên trường.
- Học phần.
- Tên đề tài.
- Thành viên.
- Giảng viên.

Slide 2 — Nội dung trình bày.

Slide 3 — Bối cảnh và vấn đề nghiên cứu.

Slide 4 — Input, Processing, Output.

Slide 5 — Các chức năng chính của Giga.

Slide 6 — Phân tích yêu cầu và use cases.

Slide 7 — Kiến trúc tổng thể hệ thống.

Slide 8 — Lựa chọn dịch vụ Cloud và lý do.

Slide 9 — Cloud dashboard và tài nguyên triển khai.

Slide 10 — Technology stack.

Slide 11 — Database và data flow.

Slide 12 — Phân công công việc.

Slide 13 — Kế hoạch thực hiện.

Slide 14 — Quy trình triển khai lên Cloud.

Slide 15 — Docker, Nginx và PostgreSQL deployment.

Slide 16 — HTTPS, security và cost control.

Slide 17 — Kết quả triển khai thực tế.

Slide 18 — Giao diện GigaChat, Settings và Skills.

Slide 19 — GigaAgent và các capability thực tế.

Slide 20 — Kết quả kiểm thử và đánh giá.

Slide 21 — Kết luận và hướng phát triển.

Slide 22 — Demo trực tiếp và Q&A.

Có thể gộp slide nếu cần.

Không biến slide thành bản sao toàn bộ báo cáo.

### Presentation design

- Aspect ratio 16:9.
- Minimalist.
- Professional.
- Clean academic design.
- Sử dụng nhận diện Giga hiện có.
- Font dễ đọc.
- Tiêu đề và nội dung phân cấp rõ ràng.
- Căn lề nhất quán.
- Hạn chế tối đa tám dòng nội dung chính trên mỗi slide.
- Ưu tiên screenshot, diagram, bảng và biểu đồ đơn giản.
- Không dùng hiệu ứng động dư thừa.
- Không sử dụng màu sắc lòe loẹt.
- Không tạo background làm giảm độ tương phản.
- Không để chữ chồng nhau.
- Không để hình bị kéo dãn.
- Không để nội dung vượt slide bounds.

Sử dụng font hỗ trợ tiếng Việt.

Tạo speaker notes cho từng slide.

Speaker notes phải giải thích:

- Nội dung cần nói.
- Điểm cần nhấn mạnh.
- Cách chuyển slide.
- Thời lượng dự kiến.

## 10. LIVE DEMONSTRATION SCRIPT

Tạo kịch bản demo trực tiếp khoảng 7–10 phút, có thể điều chỉnh theo thời gian thực tế.

Kịch bản phải đáp ứng đúng yêu cầu giảng viên.

### Part A — Bài toán

Giới thiệu:

- Input.
- Output.
- Vấn đề nghiên cứu.
- Hướng giải quyết.

### Part B — Cloud deployment

Trình diễn:

- Cloud dashboard.
- Compute instance.
- Network/firewall configuration đã được che thông tin nhạy cảm.
- Docker Compose services.
- Nginx.
- PostgreSQL.
- Health/readiness.
- Public HTTPS access.
- GitHub CI/release.
- Backup evidence.

Giải thích quy trình triển khai từng bước.

Không cần xóa hoặc redeploy production để chứng minh quy trình.

### Part C — Actual application

Mở public application URL.

Demo:

1. Đăng nhập bằng tài khoản trình diễn được phép.
2. Tạo hội thoại.
3. Gửi prompt.
4. Quan sát AI streaming.
5. Giải thích model/reasoning controls.
6. Mở lại conversation history.
7. Trình diễn Settings.
8. Hiển thị quota và usage.
9. Giới thiệu BYOK mà không tiết lộ key.
10. Trình diễn Skills/Personalization.
11. Trình diễn Agent capabilities đang được hỗ trợ.
12. Mở giao diện mobile.

Chỉ sử dụng chức năng đã được xác minh.

Các AI calls tính phí phải tuân thủ approved budget.

### Part D — Conclusion

Tóm tắt:

- Sản phẩm đạt được.
- Kiến thức Cloud đã áp dụng.
- Hạn chế.
- Hướng phát triển.

### Demo contingency plan

Chuẩn bị phương án dự phòng khi:

- Mạng Internet không ổn định.
- Cloud host unavailable.
- AI provider timeout.
- Quota exhausted.
- Authentication issue.
- Presentation computer không có quyền truy cập Cloud dashboard.

Sử dụng ảnh và video đã quay từ lần chạy thật làm evidence dự phòng.

Ghi rõ đó là evidence đã ghi lại, không giả vờ đang chạy live.

Không bật lại Mock mode để demo giả.

## 11. USER GUIDE

Tạo hướng dẫn sử dụng riêng, khoảng 4–6 trang nếu phù hợp.

Bao gồm:

- Truy cập hệ thống.
- Đăng ký/đăng nhập.
- Sử dụng GigaChat.
- Quản lý hội thoại.
- Cấu hình model.
- Provider settings.
- BYOK.
- Skills.
- Personalization.
- GigaAgent trong phạm vi thực tế.
- Logout.
- Troubleshooting.

Sử dụng screenshot thật.

Không ghi API key hoặc mật khẩu thật vào tài liệu.

## 12. DEFENSE QUESTIONS AND ANSWERS

Tạo bộ khoảng 25–35 câu hỏi phản biện kèm câu trả lời ngắn, chính xác và phù hợp hệ thống thực tế.

Các nhóm câu hỏi bắt buộc:

### Problem and architecture

- Giga giải quyết bài toán gì?
- Input và Output là gì?
- Vì sao không phải một chatbot đơn giản?
- Kiến trúc hệ thống như thế nào?

### Cloud computing

- Vì sao chọn nhà cung cấp Cloud này?
- IaaS, PaaS, SaaS là gì?
- Giga đang sử dụng loại dịch vụ nào?
- Nếu không dùng Cloud thì có được không?
- Cloud mang lại lợi ích gì?
- Cách kiểm soát chi phí?

### Deployment

- Docker có vai trò gì?
- Docker Compose giải quyết vấn đề gì?
- Nginx có vai trò gì?
- HTTPS hoạt động như thế nào?
- Frontend kết nối backend như thế nào?
- Database lưu ở đâu?
- Restart container có mất dữ liệu không?
- Cách rollback khi deploy lỗi?

### AI

- Giga tự huấn luyện mô hình hay sử dụng API?
- Gemini được tích hợp như thế nào?
- BYOK là gì?
- Giga Platform Key hoạt động ra sao?
- Vì sao cần quota?
- Streaming được thực hiện bằng cơ chế nào?

### Security

- Mật khẩu được bảo vệ như thế nào?
- API keys được lưu ở đâu?
- Làm thế nào ngăn người dùng đọc dữ liệu của nhau?
- CSRF là gì?
- Làm thế nào tránh phát sinh chi phí ngoài dự kiến?
- Tại sao chưa bật public Agent Execute nếu security gate còn đóng?

### Evaluation and future development

- Những gì đã hoàn thành?
- Hạn chế hiện tại?
- Có thể mở rộng hệ thống như thế nào?
- Hướng phát triển Memory/Plugins?
- Vì sao đã loại bỏ Mock/Real?

Mọi câu trả lời phải bám sát final implementation.

Không bịa security guarantees hoặc performance results.

## 13. REAL SCREENSHOT COLLECTION

Tạo một thư mục evidence có tổ chức:

`deliverables/academic/evidence/`

Phân nhóm:

- `cloud/`
- `deployment/`
- `application/`
- `mobile/`
- `testing/`
- `architecture/`

Mỗi ảnh phải có:

- Filename rõ nghĩa.
- Nội dung.
- Ngày chụp.
- Environment.
- Release revision nếu xác định được.
- Source hoặc route.
- Caption dự kiến.

Ưu tiên screenshot từ final release.

Không sử dụng hình ảnh AI-generated làm bằng chứng triển khai.

Không chụp:

- API keys.
- Passwords.
- Access tokens.
- Cookies.
- Private SSH keys.
- Database connection strings.
- Authorization headers.
- Personal user data.
- Private prompts.
- Raw internal reasoning.

Redact nhạy cảm bằng phương pháp không thể khôi phục từ ảnh đã xuất.

Không công khai tài liệu chứa private deployment details.

Nếu không có quyền truy cập dashboard, ghi rõ ảnh còn thiếu và cung cấp danh sách ảnh cần người dùng bổ sung.

## 14. REFERENCES

Tạo tài liệu tham khảo theo mẫu của trường:

Số thứ tự, tác giả/tổ chức, năm nếu xác minh được, tên tài liệu in nghiêng, đơn vị xuất bản hoặc website.

Ưu tiên nguồn chính thức:

- Cloud provider documentation.
- Docker documentation.
- PostgreSQL documentation.
- Nginx documentation.
- React documentation.
- TypeScript documentation.
- Backend framework documentation.
- Gemini API documentation.
- GitHub Actions documentation.
- OWASP references nếu sử dụng.
- Giga repository và technical documents.

Chỉ liệt kê tài liệu thực sự được sử dụng.

Ghi URL và ngày truy cập khi phù hợp.

Không tạo tài liệu tham khảo giả.

## 15. OUTPUT ARTIFACTS

Tạo thư mục:

`deliverables/academic/`

Nếu repository đã có thư mục báo cáo phù hợp, sử dụng thư mục hiện có.

Các file bắt buộc:

- `Giga_BaoCao_MiniProject.docx`
- `Giga_BaoCao_MiniProject.pdf`
- `Giga_Slide_BaoCao.pptx`
- `Giga_Slide_BaoCao.pdf`
- `Giga_HuongDanSuDung.docx`
- `Giga_HuongDanSuDung.pdf`
- `Giga_KichBanDemo.md`
- `Giga_CauHoiPhanBien.md`
- `Giga_Evidence_Index.md`
- `Giga_Architecture_Diagrams/`
- `evidence/`
- `Giga_MiniProject_Submission.zip`

Sử dụng công cụ tạo Word/PDF/PowerPoint thực tế có sẵn trong môi trường.

Có thể sử dụng python-docx, python-pptx, PptxGenJS, Word automation hoặc công cụ tương đương.

Không chỉ tạo Markdown rồi đổi extension thành DOCX/PPTX.

PDF phải được export từ tài liệu hoàn chỉnh.

Tạo ZIP cuối cùng chứa báo cáo, slide, hướng dẫn, kịch bản, sơ đồ và evidence đã được làm sạch.

Không đóng gói:

- `.env`.
- Secret files.
- Private SSH keys.
- Database dumps chứa dữ liệu cá nhân.
- Credentials.
- node_modules.
- Cache không cần thiết.
- Private logs.

Không tự chuyển repository private thành public hoặc chia sẻ tài liệu ra ngoài.

## 16. DOCUMENT QUALITY ASSURANCE

Sau khi tạo file:

### Word/PDF verification

- Mở và kiểm tra tài liệu.
- Kiểm tra font tiếng Việt.
- Kiểm tra đúng khổ A4.
- Kiểm tra margins.
- Kiểm tra line spacing.
- Kiểm tra mục lục và số trang.
- Kiểm tra caption.
- Kiểm tra hình ảnh.
- Kiểm tra page breaks.
- Kiểm tra bảng không bị cắt.
- Kiểm tra tổng số trang thực tế.
- Kiểm tra PDF khớp nội dung Word.

### PowerPoint verification

Render toàn bộ slide nếu tooling hỗ trợ.

Kiểm tra từng slide:

- Không text overflow.
- Không overlap.
- Không clipped elements.
- Không missing images.
- Không font corruption.
- Không sai tỷ lệ ảnh.
- Không contrast problems.
- Speaker notes đầy đủ.

Sửa các lỗi phát hiện được.

### Cross-document consistency

Báo cáo, slide, demo script và user guide phải thống nhất:

- Tên đề tài.
- Tên thành viên.
- Cloud provider.
- Architecture.
- Deployment URL.
- Release version.
- Feature scope.
- Test results.
- Known limitations.
- Future development.

Không để báo cáo nói một chức năng đã hoàn thành trong khi slide nói đang phát triển.

## 17. ACADEMIC WRITING QUALITY

Viết bằng tiếng Việt học thuật, rõ ràng và tự nhiên.

Không sử dụng văn phong quảng cáo.

Không phóng đại sản phẩm.

Không viết các đoạn chung chung thiếu liên hệ với Giga.

Không sao chép nguyên văn tài liệu Internet.

Giải thích thuật ngữ kỹ thuật khi xuất hiện lần đầu.

Ưu tiên nội dung phân tích, thiết kế, triển khai và đánh giá thực tế.

Đảm bảo người trình bày có thể hiểu và giải thích nội dung trong báo cáo.

## 18. RESOURCE-EFFICIENT EXECUTION

Do sử dụng GPT-6 Luna và ngân sách token hạn chế:

- Tận dụng source code và evidence đã có.
- Không audit lại toàn bộ repository nếu đã có closure report đáng tin cậy.
- Tạo một canonical content/evidence index.
- Tái sử dụng nội dung đã xác minh giữa Word, slide và user guide.
- Không tạo lại screenshot không cần thiết.
- Không triển khai thêm tính năng chỉ để làm báo cáo đẹp hơn.
- Không thực hiện cloud operations ngoài phạm vi được duyệt.

Tiết kiệm token bằng cách sử dụng file và script thay vì in toàn bộ báo cáo ra chat.

## 19. FINAL HANDOFF REPORT

Sau khi hoàn thành, trả về:

### Deployment evidence

- Release version.
- Commit SHA.
- Verified deployment URL.
- Environment.
- Deployment date.

### Report

- DOCX path.
- PDF path.
- Actual page count.
- Seven-section verification.

### Presentation

- PPTX path.
- PDF path.
- Slide count.
- Speaker notes status.
- Render verification.

### Demo package

- Demo script.
- User guide.
- Defense Q&A.
- Evidence folder.
- ZIP package.

### Remaining information

- Missing personal details.
- Missing screenshots.
- Unverified claims.
- Human actions needed.

Chỉ báo cáo file đã được tạo và kiểm tra thực tế.

## 20. FINAL EXECUTION DIRECTIVE

Sau khi Giga v1.0 hoàn thành deployment và release verification:

1. Thu thập final implementation và deployment evidence.
2. Xác minh Cloud architecture thực tế.
3. Chụp screenshot cần thiết.
4. Tạo sơ đồ kỹ thuật.
5. Viết báo cáo khoảng 20 trang A4 đúng bảy phần.
6. Tạo PowerPoint khoảng 18–22 slides.
7. Viết speaker notes.
8. Tạo kịch bản demo.
9. Tạo hướng dẫn sử dụng.
10. Tạo câu hỏi phản biện.
11. Export PDF.
12. Kiểm tra chất lượng tất cả file.
13. Đóng gói bộ hồ sơ nộp bài.
14. Cập nhật master closure report.

Không chỉ trả về dàn ý.

Không tạo dữ liệu giả.

Không mở rộng product scope.

**FINAL OBJECTIVE: DELIVER A COMPLETE, VERIFIED, PRESENTATION-READY CLOUD COMPUTING MINI-PROJECT SUBMISSION PACKAGE FOR GIGA V1.0.**