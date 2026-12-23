# Job Management V2 – Tài liệu bàn giao (Agent 04 → Agent 05 & các Agent tiếp theo)

## 1. Tóm tắt bàn giao
Agent 04 đã hoàn thiện **Job Management V2** gồm backend (`job-recruitment-service`) và frontend (`/recruiter/jobs`, `/recruiter/jobs/detail`, `/recruiter/jobs/edit`, `/recruiter/jobs/new`, `components/recruiter-job-form.jsx`), đảm bảo toàn bộ 132 backend unit/WebMvc tests, 40 frontend unit tests và Next.js production build đều PASS.

## 2. Ảnh hưởng đến Employer Dashboard V2 & các module khác
- **Employer Dashboard V2:** Không thay đổi API contract `/api/recruiter/dashboard`. Định nghĩa tin hết hạn (`status == PUBLISHED && expiresAt <= now`) và thống kê `OFFERED` (không gộp thành `HIRED`) hoàn toàn thống nhất với Dashboard V2.
- **Candidate:** Không sửa bất kỳ file giao diện, route, controller hay luồng ứng tuyển nào của Candidate.
- **AI Recruitment Assistant:** Bảo toàn 100% panel AI Recruitment Assistant đã tích hợp trong `recruiter-job-form.jsx` và không sửa model/inference của `ai-service`.

## 3. Dependency bàn giao cho các Agent sau
- **Agent 05 (ATS):**
  - `/recruiter/jobs` và `/recruiter/jobs/detail?id={id}` đã gắn sẵn liên kết sang `/recruiter/applications?job={id}`.
  - Khi Agent 05 mở rộng trạng thái `HIRED` hoặc pipeline chi tiết hơn, có thể bổ sung vào `JobDetailWorkspaceResponse.ApplicationStats` mà không ảnh hưởng contract hiện tại.
- **Agent 06 & Agent 12 (AI & Risk Control Center):**
  - Đề xuất contract nâng cấp risk analysis backend: `POST /api/recruiter/jobs/risk-preview` trả `{ riskLevel, riskSignals, source: "RULE_ENGINE" | "AI" }` để thay thế đánh giá client-side khi cần.
- **Agent 08 (Subscription & Billing):**
  - Đề xuất bổ sung trường `maxActiveJobs` (Integer) vào `QuotaDTO` (`GET /internal/subs/{userId}/quota`) của `subscription-service` và `SubscriptionQuotaDTO` của `job-recruitment-service` để `JobServiceImpl.enforceJobPostingQuota` đọc hạn mức động hoàn toàn từ DB thay vì mức mặc định 3 (Free) / 20 (Paid).
- **Quản trị & DB:**
  - Chạy `start-docker.cmd` để Flyway áp dụng tuần tự `V6`, `V7`, `V8` trên MySQL 8.4 và chạy `JobSchemaAndRepositoryMysqlTest` xác minh schema thực tế.

## 4. Hướng dẫn demo nhanh
1. Mở `/recruiter/jobs` → thử chuyển 7 nhóm trạng thái, tìm kiếm (debounce), sắp xếp, phân trang, xuất CSV và đóng hàng loạt.
2. Mở `/recruiter/jobs/new` → nhấn **Mẫu nội dung** để chọn mẫu soạn sẵn, quan sát **Độ hoàn thiện nội dung (Rule-based)** cập nhật theo thời gian thực và nhấn **Xem trước tin**.
3. Nhấn vào tiêu đề một tin bất kỳ → mở **Job Detail Workspace** (`/recruiter/jobs/detail?id=...`) để xem KPI hồ sơ, trạng thái kiểm duyệt/lý do từ chối, phân tích rủi ro và **Lịch sử hoạt động (`job_audit_logs`)**.
4. Chỉnh sửa tin `PUBLISHED` tại `/recruiter/jobs/edit?id=...` → xác nhận tin chuyển về `PENDING_REVIEW` mà không mất hồ sơ ứng tuyển.
