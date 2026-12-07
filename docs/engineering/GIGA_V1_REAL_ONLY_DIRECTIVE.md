# GIGA V1.0 — REAL-ONLY ARCHITECTURE AND FINAL UI/UX AUDIT

## 1. PRODUCT OWNER DIRECTIVE

Tiếp tục GIGA V1.0 FEATURE FREEZE, FINAL STABILIZATION AND PUBLIC RELEASE.

Product owner bổ sung hai yêu cầu bắt buộc trước khi phát hành:

1. Loại bỏ hoàn toàn chế độ Mock/Real khỏi sản phẩm.
2. Audit và khắc phục toàn bộ lỗi bố cục, responsive, alignment, overlap và visual inconsistency trên giao diện.

Không phát triển thêm các module mới ngoài phạm vi đã chốt.

Tập trung hoàn thiện sản phẩm hiện tại để publish.

## 2. REMOVE MOCK/REAL PRODUCT ARCHITECTURE

Giga v1.0 phải hoạt động theo kiến trúc Real-only.

Người dùng không còn lựa chọn Mock mode hoặc Real mode.

Ứng dụng phải luôn kết nối với backend API thực tế.

### 2.1. Audit existing implementation

Kiểm tra toàn bộ references liên quan:

- ApiMode.
- ApiModeContext.
- ApiModeProvider.
- useApiMode.
- toggleMode.
- mockDataAdapter.
- MockDataAdapter.
- Mock authentication.
- Demo workspace fixtures.
- Mock/Real preferences trong localStorage và sessionStorage.
- Mock-related environment variables.
- Runtime mode selection.
- Mock fallback.
- Mode-dependent routing.

Sử dụng targeted search để tiết kiệm token.

Các file đã xác định trên repository gồm:

- `apps/web/src/app/context/ApiModeContext.tsx`
- `apps/web/src/app/context/AuthContext.tsx`
- `apps/web/src/app/App.tsx`
- `apps/web/src/app/Layout.tsx`
- `apps/web/src/features/chat/ChatView.tsx`
- `apps/web/src/features/settings/SettingsView.tsx`
- `apps/web/src/features/skills/SkillsView.tsx`
- `apps/web/src/features/skills/PersonalizationView.tsx`
- `apps/web/src/lib/api/mock-adapter.ts`
- Các Agent components và contract consumers liên quan.

Danh sách này không đầy đủ. Xác minh toàn bộ references thực tế trước khi sửa.

### 2.2. Remove user-facing mode selection

Loại bỏ:

- Mock/Real toggle.
- Mock/Real badges.
- Mode selection menu.
- Mode selection settings.
- Mode switch notifications.
- Demo account login.
- Mock authentication bypass.
- User-facing fixture data.
- Mode-specific navigation.
- Mode-specific loading logic không còn cần thiết.

Không chỉ ẩn các component bằng CSS.

Loại bỏ logic và dependency không còn được sử dụng.

### 2.3. Simplify application architecture

Chuyển toàn bộ production application sang API client thực tế.

Loại bỏ ApiModeContext và ApiModeProvider khi không còn consumer.

Loại bỏ ApiMode type nếu không còn cần thiết.

Đơn giản hóa các conditional branches phụ thuộc Mock/Real.

Không hardcode mode = real để che giấu kiến trúc cũ.

Không thay thế mode switch bằng một cơ chế debug switch khác có thể truy cập từ production.

Production application chỉ có một API execution path.

### 2.4. Authentication

Authentication phải luôn dựa trên backend session thực tế.

Không cho phép:

- Fake login.
- Mock user.
- Mock session.
- Client-side authentication bypass.
- Fixture account tồn tại trong production bundle.
- Sử dụng localStorage làm nguồn xác thực.

Giữ nguyên authentication recovery, session expiry, request fencing và safe redirects đã được triển khai.

HTTP 401 phải đưa application về trạng thái session-expired hoặc login phù hợp.

Không tự động phát lại mutation sau khi đăng nhập lại nếu chưa có idempotency guarantee.

### 2.5. Browser storage cleanup

Kiểm tra dữ liệu Mock/Real từ phiên bản cũ.

Loại bỏ các storage keys dành riêng cho:

- Mode preference.
- Fake authentication.
- Demo conversation data.
- Demo workspace/run data.
- Các fixture persistence khác không còn sử dụng.

Chỉ xóa các key thuộc cơ chế Mock đã xác định.

Không sử dụng localStorage.clear() hoặc sessionStorage.clear() một cách tùy tiện.

Bảo toàn theme, legitimate user preferences và các dữ liệu hợp lệ khác.

Không tự động upload hoặc chuyển dữ liệu Mock cũ sang backend.

Kiểm thử upgrade từ browser đã từng sử dụng Mock mode.

### 2.6. Test-only mocks

Không xóa toàn bộ mock testing infrastructure.

Giữ lại khi cần thiết:

- Unit test mocks.
- HTTP fixtures.
- Deterministic fake providers.
- Integration test adapters.
- Browser test fixtures.
- Disposable PostgreSQL.
- Contract fixtures.

Di chuyển mock implementation cần thiết vào phạm vi test-only.

Production entrypoints không được import test adapters.

Production bundle không được chứa cơ chế Mock authentication, Mock runtime hoặc fixture data có thể kích hoạt.

Browser E2E có thể dùng deterministic backend fixtures nhưng application vẫn phải sử dụng HTTP API path thực tế.

Cập nhật các test phụ thuộc ApiModeProvider.

Không xóa regression tests có giá trị chỉ để đạt build PASS.

## 3. PRESERVE REAL PRODUCT CAPABILITIES

Việc loại bỏ Mock/Real không đồng nghĩa với việc loại bỏ:

- Giga Platform Key.
- Gemini BYOK.
- Reasoning controls.
- Light/Dark themes.
- Ask/Plan/Execute distinctions.
- Backend capability discovery.
- Security feature flags.
- Test infrastructure.

Các tính năng này có mục đích riêng và phải được giữ nguyên khi thuộc phạm vi phát hành.

## 4. HONEST UNAVAILABLE STATES

Nếu backend chưa hỗ trợ một capability:

- Hiển thị unavailable hoặc disabled rõ ràng.
- Không sử dụng fixture thay thế.
- Không tạo fake success.
- Không tạo dữ liệu giả.
- Không invent API.
- Không tự bật feature flag để làm giao diện trông hoàn chỉnh.

Đối với GigaAgent:

- Giữ workspace, run history, messages, timeline, files và verification dựa trên backend thực tế.
- Các chức năng chưa có API được reviewed phải disabled hoặc ẩn khỏi phạm vi phát hành.
- Không hiển thị Demo workspace, Demo run hoặc Demo artifact như dữ liệu người dùng.
- Không tạo simulated approval hoặc simulated execution trong production.
- Live Cloud Execute vẫn bị khóa khi chưa đạt security GO.

Các phần Demo-only của PR #70, PR #76 và những PR tương tự không còn bắt buộc cho Giga v1.0.

Đánh giá lại các PR này. Chỉ tích hợp phần có giá trị cho Real-only product.

Giữ implementation còn lại cho future release, không xóa branch tùy tiện.

## 5. FULL UI/UX AUDIT

Thực hiện audit trực tiếp bằng browser trên application thực tế.

Không chỉ đọc CSS rồi tuyên bố giao diện đã được kiểm tra.

Kiểm tra toàn bộ những route thuộc phạm vi Giga v1.0.

### 5.1. Application shell

Kiểm tra và sửa:

- Header alignment.
- Sidebar alignment.
- Sidebar width.
- Collapsed sidebar.
- Main content width.
- Navigation spacing.
- Logo alignment.
- Account menu.
- Theme switch.
- Mobile drawer.
- Header và sidebar stacking.
- Sticky/fixed positioning.
- Content bị header che.
- Horizontal overflow.
- Incorrect scrollbar.
- Body scroll lock.

Sau khi xóa Mock/Real toggle, điều chỉnh lại spacing để không để lại khoảng trống bất thường.

### 5.2. GigaChat

Kiểm tra:

- Conversation sidebar.
- Conversation title overflow.
- New Chat button.
- Empty conversation.
- Long message.
- Markdown.
- Code block.
- Wide table.
- Copy controls.
- Model selector.
- Reasoning selector.
- Chat composer.
- Send/Stop button.
- Retry/Regenerate controls.
- Streaming state.
- Error messages.
- Loading indicators.

Khắc phục:

- Composer đè lên nội dung chat.
- Message bubble vượt chiều rộng.
- Code block làm tràn trang.
- Dropdown bị cắt.
- Icon và text lệch nhau.
- Nút bị chồng lên nhau.
- Nội dung nhảy khi streaming.
- Auto-scroll sai.
- Input bị che trên mobile khi bàn phím mở.

### 5.3. GigaAgent

Kiểm tra:

- Workspace sidebar.
- Workspace header.
- Run history.
- Message thread.
- Agent composer.
- Timeline.
- Step details.
- Verification panel.
- File explorer.
- Source preview.
- Diff viewer.
- Tabs.
- Empty states.
- Unavailable capability states.

Đặc biệt kiểm tra:

- Panel quá rộng.
- File explorer đè content.
- Diff lines gây horizontal overflow.
- Split-view không phù hợp mobile.
- Drawer bị sidebar che.
- Tabs vượt viewport.
- Long filenames.
- Long paths.
- Long logs.
- Toolbar wrapping.
- Scroll containers lồng nhau.

Không đưa Demo-only controls trở lại để lấp đầy giao diện.

### 5.4. Settings, Skills and Personalization

Kiểm tra:

- Settings navigation.
- Account section.
- Provider Credentials.
- Giga Key usage.
- BYOK forms.
- Appearance.
- Skills cards.
- Skill editor.
- Personalization forms.
- Modal.
- Validation feedback.
- Loading and error states.

Đảm bảo:

- Label thẳng hàng.
- Input có kích thước nhất quán.
- Button spacing hợp lý.
- Modal không vượt viewport.
- Form không bị cắt trên mobile.
- Long values không phá layout.
- Credential metadata được hiển thị an toàn.
- Empty states không tạo khoảng trống bất thường.

### 5.5. Authentication pages

Kiểm tra login/register/session-expired:

- Form alignment.
- Responsive width.
- Vertical overflow.
- Keyboard navigation.
- Validation errors.
- Loading state.
- Autofill.
- Password visibility controls nếu có.
- Login recovery.

Không còn Demo login hoặc lựa chọn Mock/Real.

## 6. RESPONSIVE TEST MATRIX

Kiểm thử tối thiểu trên các viewport:

- 320 × 568.
- 375 × 812.
- 390 × 844.
- 430 × 932.
- 768 × 1024.
- 1024 × 768.
- 1280 × 800.
- 1440 × 900.
- 1920 × 1080.

Kiểm tra cả Light và Dark theme.

Kiểm tra browser zoom 125%, 150% và 200% trên các luồng quan trọng.

Ưu tiên full browser matrix cho application shell, Chat, Agent và Settings.

Không lặp lại toàn bộ functional test ở mọi viewport nếu không mang lại thêm giá trị.

Sử dụng automated layout assertions để phát hiện:

- Document horizontal overflow.
- Clipped controls.
- Overlapping interactive elements.
- Content outside viewport.
- Unexpected layout shifts.
- Inaccessible dialog actions.

Các scroll container có chủ đích như code block hoặc diff viewer được phép horizontal scrolling bên trong, nhưng không được làm tràn toàn trang.

## 7. VISUAL CONSISTENCY

Giữ nguyên phong cách Giga hiện có:

- Minimal.
- Modern.
- Neutral.
- Professional.
- Không màu mè.
- Không hiệu ứng trang trí dư thừa.

Chuẩn hóa theo design tokens hiện tại:

- Font family.
- Font size.
- Font weight.
- Line height.
- Spacing.
- Border radius.
- Border color.
- Surface colors.
- Button sizes.
- Input heights.
- Icon sizes.
- Hover states.
- Focus states.
- Disabled states.
- Loading indicators.

Không redesign toàn bộ sản phẩm.

Không thêm UI framework mới nếu không cần thiết.

Ưu tiên sửa shared components và root layout thay vì thêm CSS override riêng lẻ cho từng lỗi.

Không sử dụng z-index cực lớn hoặc !important tùy tiện để che lỗi kiến trúc layout.

## 8. ACCESSIBILITY

Kiểm tra:

- Keyboard navigation.
- Visible focus.
- Focus restoration.
- Modal focus trap.
- Accessible names.
- Escape handling.
- Color contrast.
- Screen-reader announcements.
- Reduced motion.
- Touch target sizes.

Không tạo focus traps ngoài dialog cần thiết.

Không sử dụng màu sắc làm tín hiệu duy nhất cho lỗi hoặc trạng thái.

## 9. VISUAL EVIDENCE

Tạo tài liệu:

`docs/evidence/GIGA_V1_UI_AUDIT.md`

Mỗi finding phải ghi:

- Finding ID.
- Route.
- Viewport.
- Theme.
- Description.
- Severity.
- Root cause.
- Changed files.
- Before screenshot.
- After screenshot.
- Regression test.
- Verification result.

Phân loại:

- P0: Application không sử dụng được.
- P1: Control quan trọng bị che hoặc overlap.
- P2: Responsive/visual inconsistency ảnh hưởng UX.
- P3: Cosmetic issue nhỏ.

Sửa tất cả P0/P1 và P2 có ảnh hưởng đáng kể.

Không kéo dài release chỉ để chỉnh những khác biệt cosmetic không đáng kể.

Nếu không có browser tooling, ghi rõ blocker. Không tạo ảnh giả hoặc tuyên bố visual QA PASS.

## 10. REAL-ONLY ACCEPTANCE TESTS

Bắt buộc xác minh:

1. Không còn Mock/Real toggle.
2. Không còn runtime mode selection.
3. Không còn Mock authentication.
4. Không thể truy cập fixture account.
5. Browser storage cũ không thể kích hoạt Mock.
6. API failure không chuyển sang Mock.
7. Backend unavailable hiển thị lỗi trung thực.
8. 401 recovery hoạt động đúng.
9. Chat sử dụng API thực.
10. Skills và Settings sử dụng API thực.
11. Agent capabilities phản ánh backend.
12. Unavailable features không tạo fake success.
13. Test fixtures không xuất hiện trong production bundle.
14. Desktop/mobile không có release-blocking overlap.
15. Light/Dark theme hoạt động đúng.
16. Full regression suite PASS.

Kiểm tra bằng disposable database và deterministic provider khi có thể.

Không phát sinh chi phí provider ngoài authorization.

## 11. GIT AND INTEGRATION

Audit các PR đang mở trước khi bắt đầu.

Ưu tiên tích hợp Real-only architecture với các thay đổi Settings, routing và regression tests đã có.

Không tiếp tục phát triển các PR Demo-only không còn thuộc release scope.

Tạo scoped branch/PR theo Git conventions.

Có thể chia thành:

- Real-only runtime cleanup.
- Final responsive and visual stabilization.

Không tạo quá nhiều PR nhỏ nếu chúng làm tăng integration overhead.

Giữ nguyên sáu file chưa commit ban đầu nếu chúng vẫn tồn tại.

Không ghi đè công việc đang có.

## 12. FINAL VERIFICATION

Chạy:

- Web typecheck.
- Web unit/integration tests.
- Web production build.
- Production bundle security scan.
- Backend checks nếu shared contract bị ảnh hưởng.
- Real PostgreSQL integration.
- Browser E2E.
- Responsive/layout assertions.
- Git workflow validation.
- Dependency audit.
- git diff --check.

Ghi exact HEAD SHA và CI links.

Không lấy CI của phiên bản trước làm bằng chứng cho release mới.

## 13. DOCUMENTATION AND RELEASE

Cập nhật:

- README.md.
- Architecture documentation.
- API contracts nếu bị ảnh hưởng.
- Master prompt.
- Execution ledger.
- Closure report.
- Release notes.

Xóa các hướng dẫn dành cho người dùng về Mock/Real.

Mô tả rõ:

Giga v1.0 is a Real API-only application. Mock implementations are restricted to isolated automated testing.

Đánh giá lại frozen release scope để loại bỏ toàn bộ Demo-only functionality.

Giữ nguyên human approval gates, production migration gates, security GO và provider budget constraints.

Sau khi hoàn thành Real-only cleanup và UI audit, tiếp tục final integration, release acceptance và authorized deployment theo GIGA V1.0 FEATURE FREEZE prompt.

Không quay lại open-ended feature development.

## 14. EXECUTE NOW

Bắt đầu ngay:

1. Audit runtime Mock/Real references.
2. Loại bỏ mode switching architecture.
3. Chuyển production application sang Real-only API path.
4. Bảo toàn test-only fixtures.
5. Audit toàn bộ giao diện bằng browser.
6. Sửa alignment, overlap, overflow và responsive issues.
7. Chạy regression tests.
8. Lưu before/after evidence.
9. Tích hợp với final release candidate.
10. Tiếp tục quy trình publish Giga v1.0 khi đủ điều kiện.

Không chỉ trả về báo cáo hoặc implementation plan.

**FINAL OBJECTIVE: A CLEAN, CONSISTENT, REAL-ONLY GIGA V1.0 READY FOR PUBLIC RELEASE.**