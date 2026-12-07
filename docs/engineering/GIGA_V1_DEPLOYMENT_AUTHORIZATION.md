# GIGA V1.0 — FINAL DEPLOYMENT AUTHORIZATION AND EXECUTION

## 1. EXPLICIT OWNER AUTHORIZATION

Tôi là product owner của dự án Giga.

Tôi chính thức cho phép Codex thực hiện deployment Giga v1.0 lên DigitalOcean Droplet hiện có sau khi hoàn thành các release-critical fixes và verification.

Không cần hỏi lại quyền thực hiện deployment thông thường.

Directive này thay thế các yêu cầu hỏi lại quyền deploy thông thường trong các master prompt trước.

Tôi cho phép:

- Kiểm tra DigitalOcean Droplet hiện có.
- Chẩn đoán và khôi phục SSH access bằng phương thức an toàn.
- Kiểm tra production services.
- Kiểm tra firewall configuration.
- Khôi phục SSH allowlist giới hạn theo operator IP đã xác minh nếu cần và có quyền quản trị phù hợp.
- Tạo backup trước deployment theo runbook hiện có.
- Kiểm tra backup và restore readiness.
- Build release artifacts.
- Triển khai revision đã được review và đủ điều kiện release.
- Thực hiện restart cần thiết theo runbook.
- Kiểm tra production sau deployment.
- Rollback về revision ổn định trước đó nếu deployment thất bại.

Không cần dừng lại để hỏi lại những quyền đã được cấp ở trên.

Các approval gate riêng đối với production database migrations, Gemini budget initialization, paid provider calls, credential rotation, destructive data operations và live Cloud Agent Execute vẫn phải được tuân thủ.

Không bypass GitHub branch protection hoặc giả mạo independent review.

## 2. STOP OPEN-ENDED DEVELOPMENT

Feature Freeze vẫn có hiệu lực.

Không bắt đầu thêm Memory, Plugins, RAG, repository import hoặc Cloud Agent runtime expansion.

Chỉ hoàn thiện:

- Real-only architecture.
- Loại bỏ Mock/Real switching.
- Các chức năng hiện có thuộc phạm vi v1.0.
- UI alignment, overlap, overflow và responsive fixes.
- Authentication.
- GigaChat.
- Provider settings.
- Skills và Personalization.
- Các Agent capabilities đã được xác minh.
- Release-critical security.
- Regression tests.

Không tiếp tục mở rộng backlog.

Không trì hoãn deployment vì lỗi cosmetic nhỏ hoặc tính năng đã defer.

## 3. IMMEDIATE SSH RECOVERY

SSH timeout hiện là blocker kỹ thuật cần xử lý ngay.

Không chỉ báo cáo SSH timeout rồi dừng.

Thực hiện chẩn đoán:

1. Xác minh DigitalOcean Droplet ID, trạng thái và IP hiện tại.
2. Kiểm tra DigitalOcean Cloud Firewall.
3. Kiểm tra operator public IP bằng phương thức đáng tin cậy.
4. Kiểm tra SSH allowlist hiện có.
5. Kiểm tra TCP port 22 connectivity.
6. Kiểm tra SSH configuration, username, identity file và known_hosts.
7. Chạy SSH verbose diagnostics.
8. Kiểm tra khả năng sử dụng DigitalOcean Console hoặc recovery access nếu SSH vẫn không kết nối được.

Nếu nguyên nhân là operator IP đã thay đổi, được phép cập nhật SSH allowlist giới hạn đúng IPv4 /32 hoặc IPv6 /128 đã xác minh, giữ nguyên các security controls hiện tại.

Không mở SSH cho toàn Internet.

Không mở PostgreSQL public.

Không disable firewall.

Không disable SSH host-key verification.

Không bật password authentication hoặc root access trái chính sách hiện có.

Không reset production credentials hoặc reboot Droplet tùy tiện.

Nếu thiếu quyền truy cập DigitalOcean Console hoặc credentials cần thiết, báo cáo chính xác thao tác duy nhất cần owner thực hiện, thay vì tiếp tục hỏi quyền deploy chung chung.

## 4. VERIFY RELEASE READINESS

Đọc master execution ledger và xác định revision mới nhất.

Hoàn thành những release-critical items còn thiếu.

Xác minh:

- Real-only application.
- Không còn Mock authentication.
- Không có fake data fallback.
- UI không có lỗi overlap nghiêm trọng.
- Frontend typecheck/test/build.
- Backend typecheck/test/build.
- PostgreSQL integration.
- Docker Compose smoke.
- Dependency audit.
- Production bundle security.
- Final integration CI.

Không sử dụng CI của branch cũ làm bằng chứng cho final release.

Không phát hành từ dirty worktree.

Không ghi đè sáu file chưa commit ban đầu.

Không yêu cầu toàn bộ historical Linear backlog phải Done trước deployment.

## 5. PRODUCTION PREFLIGHT

Sau khi SSH được khôi phục:

- Kiểm tra deployed revision hiện tại.
- Kiểm tra Docker services.
- Kiểm tra PostgreSQL.
- Kiểm tra Nginx.
- Kiểm tra CPU/RAM/Disk.
- Kiểm tra TLS.
- Kiểm tra runtime permissions.
- Kiểm tra environment configuration mà không in secrets.
- Kiểm tra migration status.
- Kiểm tra backup freshness.
- Tạo và xác minh backup trước deployment.
- Xác định exact rollback revision và image.

Đặc biệt kiểm tra migration 021/022, Giga Key budget ledger và các migration mới trong release.

Nếu cần approval riêng cho production migration hoặc budget initialization, trình bày một consolidated approval request với exact migration list, impact, backup, rollback và thao tác cụ thể.

Không hỏi lại quyền deploy đã được cấp.

## 6. EXECUTE ACTUAL DEPLOYMENT

Khi các release gates cần thiết đã đạt:

**DEPLOY THE APPLICATION. DO NOT STOP AT RELEASE READINESS.**

Sử dụng DigitalOcean Droplet hiện có.

Thực hiện đúng production runbook đã được xác minh:

1. Chuẩn bị exact release artifact.
2. Xác minh commit SHA.
3. Xác minh backup.
4. Thực hiện các migration đã được phê duyệt nếu cần.
5. Khởi chạy revision mới.
6. Kiểm tra service health.
7. Kiểm tra Nginx.
8. Kiểm tra public HTTPS.
9. Kiểm tra application startup.
10. Xác minh revision đang chạy thực sự là revision mới.

Không chỉ build image rồi báo cáo READY.

Không chỉ push code lên GitHub.

Không chỉ tạo release candidate.

Không chỉ kiểm tra /health của phiên bản đang chạy cũ.

Phải xác minh revision mới đã được triển khai thành công.

## 7. POST-DEPLOYMENT ACCEPTANCE

Kiểm tra trực tiếp public application:

- HTTPS hợp lệ.
- /login.
- /health.
- Authentication.
- Chat history.
- Settings.
- Provider configuration.
- Quota và usage.
- Skills.
- Personalization.
- Agent capability states.
- Desktop/mobile layout.
- Không còn Mock/Real toggle.
- Không có production Mock fallback.
- Không có unexpected server errors.

Chỉ thực hiện live AI calls trong ngân sách đã được phê duyệt.

Không bật live Cloud Agent Execute nếu security GO chưa được cấp.

Kiểm tra logs và xác minh deployed commit SHA.

Nếu deployment thất bại, thực hiện rollback theo runbook đã xác minh, sau đó kiểm tra phiên bản ổn định hoạt động trở lại.

## 8. SUCCESS CRITERIA

Chỉ được tuyên bố DEPLOYED SUCCESSFULLY khi có đủ:

- New deployed commit SHA.
- Running image identifier.
- Deployment timestamp.
- Public HTTPS URL.
- Healthy application services.
- Database connectivity.
- Migration status.
- Post-deployment verification.
- Backup evidence.
- Rollback readiness.

HTTP 200 từ phiên bản cũ không được tính là deployment thành công.

## 9. FINAL REPORT FORMAT

Chỉ trả về báo cáo ngắn:

- Deployment status: DEPLOYED / ROLLED BACK / BLOCKED.
- Previous revision:
- New revision:
- DigitalOcean environment:
- Public URL:
- SSH status:
- Backup:
- Migration status:
- Production verification:
- Remaining blockers:

Nếu BLOCKED, phải ghi chính xác:

- Command hoặc thao tác thất bại.
- Error message.
- Root cause đã xác minh hoặc giả thuyết còn cần kiểm chứng.
- Những remediation đã thử.
- Một thao tác cụ thể cần owner thực hiện nếu không thể tự giải quyết.

Không sử dụng READY FOR DEPLOYMENT làm trạng thái kết thúc nếu vẫn có thể thực hiện deployment trong quyền hạn đã cấp.

## 10. EXECUTE NOW

Ngừng lập thêm kế hoạch.

Hoàn thiện release-critical fixes.

Khôi phục SSH.

Thực hiện production preflight.

Deploy Giga v1.0 ngay khi đủ điều kiện.

Xác minh application thực tế.

Sau khi deployment thành công, chuyển sang phase tạo báo cáo Word, PDF, PowerPoint và bộ hồ sơ demo đã được giao trước đó.

**FINAL OBJECTIVE: GIGA V1.0 ACTUALLY RUNNING ON DIGITALOCEAN, NOT MERELY READY FOR DEPLOYMENT.**